"""face-service: private, every route needs X-Internal-Key. Called only by the API's footage module.

Consent is enforced here as well as in the API: a face is compared only with fans who opted in and who hold a ticket
for that event or attended that past show. An embedding is written only for an enrolled fan's own selfie; faces in
show media that match nobody are never stored.
"""
import os
import subprocess
import tempfile
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor

import boto3
import cv2
import numpy as np
import psycopg
from botocore.config import Config
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel

from pipeline import Pipeline, ahead, decode, exact_edges, segments, similarity, video_frames

# FACE_MODEL is one model ("sface", "auraface") or a cascade "sface+auraface": the first model is a fast filter on
# every face, the last one decides. FACE_THRESHOLD belongs to the last model, FACE_PREFILTER to the first.
MODEL = os.environ.get("FACE_MODEL", "sface")
MODELS = tuple(m.strip() for m in MODEL.split("+") if m.strip())
FIRST, FINAL = MODELS[0], MODELS[-1]
THRESHOLD = float(os.environ["FACE_THRESHOLD"]) if os.environ.get("FACE_THRESHOLD") else None
PREFILTER = float(os.environ["FACE_PREFILTER"]) if os.environ.get("FACE_PREFILTER") else None
KEY = os.environ.get("FACE_INTERNAL_KEY", "")
MAX_REFS = 3
WORKERS = 3
CLIP_PAD_S = float(os.environ.get("CLIP_PAD_S", "0"))   # seconds kept before the first and after the last matched frame
CLIP_MIN_S = 1.0                                         # a shorter appearance still gives a clip this long

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
pipe = Pipeline(MODELS)
lock = threading.Lock()   # OpenCV models are not safe to call from two threads at once
pipe.faces(np.zeros((640, 480, 3), np.uint8))   # warm the detector so the first selfie is not the slow one
if pipe.aura is not None:
    pipe.aura.run(None, {pipe.aura.get_inputs()[0].name: np.zeros((1, 3, 112, 112), np.float32)})
jobs: dict = {}


def auth(x_internal_key: str = Header(default="")):
    if not KEY or x_internal_key != KEY:
        raise HTTPException(status_code=401, detail="unauthorized")


def db():
    return psycopg.connect(os.environ["DATABASE_URL"], autocommit=True)


def s3():
    return boto3.client(
        "s3", endpoint_url=os.environ["S3_ENDPOINT"], region_name=os.environ.get("S3_REGION", "auto"),
        aws_access_key_id=os.environ["S3_ACCESS_KEY_ID"], aws_secret_access_key=os.environ["S3_SECRET_ACCESS_KEY"],
        config=Config(s3={"addressing_style": os.environ.get("S3_ADDRESSING", "virtual")}, request_checksum_calculation="when_required", response_checksum_validation="when_required"),
    )


BUCKET = lambda: os.environ["S3_BUCKET"]  # noqa: E731


def get_bytes(key: str) -> bytes:
    return s3().get_object(Bucket=BUCKET(), Key=key)["Body"].read()


def put_bytes(key: str, data: bytes, content_type: str) -> None:
    s3().put_object(Bucket=BUCKET(), Key=key, Body=data, ContentType=content_type)


def need_threshold() -> float:
    if THRESHOLD is None:
        # The threshold comes from the test harness on the team's own photos. It is never guessed.
        raise HTTPException(status_code=503, detail="FACE_THRESHOLD is not set")
    if len(MODELS) > 1 and PREFILTER is None:
        raise HTTPException(status_code=503, detail="FACE_PREFILTER is not set")
    return THRESHOLD


class EnrollBody(BaseModel):
    user_id: uuid.UUID
    keys: list[str]


class ScanBody(BaseModel):
    media_ids: list[uuid.UUID] | None = None
    show_id: uuid.UUID | None = None


class ScanUserBody(BaseModel):
    user_id: uuid.UUID
    show_ids: list[uuid.UUID]


@app.get("/health")
def health():
    return {"ok": True, "model": MODEL, "threshold": THRESHOLD, "prefilter": PREFILTER if len(MODELS) > 1 else None}


@app.post("/enroll", dependencies=[Depends(auth)])
def enroll(body: EnrollBody):
    results = []
    with db() as conn:
        opted = conn.execute("select footage_opt_in from users where id = %s and deleted_at is null", (body.user_id,)).fetchone()
        if not opted or not opted[0]:
            raise HTTPException(status_code=403, detail="the fan has not opted in")
        for key in body.keys:
            # A selfie key always sits under the fan's own folder.
            if not key.startswith(f"faces/{body.user_id}/"):
                results.append({"key": key, "ok": False, "problem": "We could not use this photo. Try another one."})
                continue
            img = decode(get_bytes(key))
            if img is None:
                results.append({"key": key, "ok": False, "problem": "We could not read this photo. Try another one."})
                continue
            with lock:
                face, problem = pipe.enrol_check(img)
            if problem:
                results.append({"key": key, "ok": False, "problem": problem})
                continue
            for m in MODELS:   # one row per model for the same selfie
                conn.execute(
                    "insert into face_references (user_id, model, embedding, quality, source_key) values (%s, %s, %s, %s::jsonb, %s)",
                    (body.user_id, m, face.embeddings[m].tolist(),
                     '{"faceWidth": %d, "blur": %.1f, "detScore": %.3f}' % (face.width / face.scale, face.blur, face.det_score), key))
            results.append({"key": key, "ok": True})
        # Keep the newest three selfies (per model).
        conn.execute(
            """delete from face_references where user_id = %s and id not in (
                 select id from (select id, row_number() over (partition by model order by created_at desc, id) as rn
                                 from face_references where user_id = %s) x where rn <= %s)""",
            (body.user_id, body.user_id, MAX_REFS))
        n = conn.execute("select count(*) from face_references where user_id = %s and model = %s", (body.user_id, FINAL)).fetchone()[0]
    return {"results": results, "references": n}


ELIGIBLE = """
  select u.id, r.model, r.embedding from users u join face_references r on r.user_id = u.id and r.model = any(%(models)s)
  where u.footage_opt_in and u.deleted_at is null and (%(user)s::uuid is null or u.id = %(user)s::uuid)
    and (exists (select 1 from tickets t where t.user_id = u.id and t.event_id = %(show)s and t.status <> 'cancelled')
      or exists (select 1 from past_attendance pa where pa.user_id = u.id and pa.show_id = %(show)s))
"""


def references(conn, show_id, user_id=None) -> dict:
    """user id → {model → reference embeddings}, for fans who may be searched in this show.

    A fan enrolled before a model was added has no reference for it and is left out until they retake the selfie.
    """
    out: dict = {}
    for uid, model, emb in conn.execute(ELIGIBLE, {"models": list(MODELS), "show": show_id, "user": user_id}).fetchall():
        out.setdefault(str(uid), {}).setdefault(model, []).append(np.asarray(emb, dtype=np.float32))
    return {uid: by for uid, by in out.items() if all(m in by for m in MODELS)}


def best_user(face, img, refs: dict, threshold: float):
    """The one fan this face matches best, if the score clears the threshold. `img` is the full-size photo or frame.

    Cascade: the first model's score picks the candidates (FACE_PREFILTER); only then is the face embedded with the
    last model, whose score alone decides. Most faces in a crowd never reach the slow model.
    """
    cands = refs
    if len(MODELS) > 1:
        cands = {uid: by for uid, by in refs.items() if max(similarity(face.embeddings[FIRST], e) for e in by[FIRST]) >= PREFILTER}
        if not cands:
            return None, -1.0
        with lock:
            face.embeddings.update(pipe.embed(img, face.row, (FINAL,)))
        if FINAL not in face.embeddings:
            return None, -1.0
    best, score = None, -1.0
    for uid, by in cands.items():
        s = max(similarity(face.embeddings[FINAL], e) for e in by[FINAL])
        if s > score:
            best, score = uid, s
    return (best, score) if best is not None and score >= threshold else (None, score)


def detect(img) -> list:
    """Usable faces with the first model's embedding."""
    with lock:
        return pipe.faces(img, models=(FIRST,))


def jpeg(img) -> bytes:
    return cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 85])[1].tobytes()


def thumb(img, box) -> bytes:
    """A square crop around the face with some room, 480 px."""
    x, y, w, h = box
    cx, cy, half = x + w / 2, y + h / 2, max(w, h) * 1.6
    H, W = img.shape[:2]
    x0, y0, x1, y1 = int(max(0, cx - half)), int(max(0, cy - half)), int(min(W, cx + half)), int(min(H, cy + half))
    return jpeg(cv2.resize(img[y0:y1, x0:x1], (480, 480), interpolation=cv2.INTER_AREA))


def store_match(conn, media_id, user_id, score, t0, t1, box, thumb_key, clip_key) -> bool:
    """Writes a match unless the fan removed this moment before. Returns whether a row was written."""
    hidden = conn.execute("select 1 from footage_matches where media_id = %s and user_id = %s and hidden limit 1", (media_id, user_id)).fetchone()
    if hidden:
        return False
    conn.execute(
        """insert into footage_matches (media_id, user_id, score, t_start, t_end, box, thumb_key, clip_key)
           values (%s, %s, %s, %s, %s, %s::jsonb, %s, %s)
           on conflict (media_id, user_id, t_start) do update set score = excluded.score, t_end = excluded.t_end, box = excluded.box,
             thumb_key = excluded.thumb_key, clip_key = excluded.clip_key""",
        (media_id, user_id, score, round(t0, 2), round(t1, 2), str(list(box)).replace("'", '"'), thumb_key, clip_key))
    return True


def scan_photo(conn, media, refs, threshold) -> int:
    img = decode(get_bytes(media["storage_key"]))
    if img is None:
        return 0
    small, _ = pipe.resize(img)
    n = 0
    for face in detect(img):
        uid, score = best_user(face, img, refs, threshold)
        if not uid:
            continue
        key = f"clips/{uid}/{media['id']}-thumb.jpg"
        put_bytes(key, thumb(small, face.box), "image/jpeg")
        n += store_match(conn, media["id"], uid, score, 0, 0, face.original_box(), key, None)
    return n


def scan_video(conn, media, refs, threshold) -> int:
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, "in" + os.path.splitext(media["storage_key"])[1])
        s3().download_file(BUCKET(), media["storage_key"], src)
        hits: dict = {}   # user → [(t, face, score, thumbnail jpeg)]; frames themselves are not kept
        for t, frame in ahead(video_frames(src, 2.0)):
            small = None
            for face in detect(frame):
                uid, score = best_user(face, frame, refs, threshold)
                if uid:
                    small = pipe.resize(frame)[0] if small is None else small
                    hits.setdefault(uid, []).append((t, face, score, thumb(small, face.box)))
        n = 0
        for uid, rows in hits.items():
            mine = {uid: refs[uid]}

            def seen_near(face):
                """Is the fan matched in a frame, looking only around where `face` was half a second away?"""
                x, y, w, h = face.original_box()
                x0, y0, x1, y1 = int(max(0, x - 2 * w)), int(max(0, y - 2 * h)), int(x + 3 * w), int(y + 3 * h)

                def seen(frame) -> bool:
                    crop = np.ascontiguousarray(frame[y0:y1, x0:x1])
                    return crop.size > 0 and any(best_user(f, crop, mine, threshold)[0] for f in detect(crop))
                return seen

            # Sampled frames less than 2 s apart are one appearance. Each one is then cut from the first frame the
            # fan is matched in to the last, found to the frame; CLIP_PAD_S adds room on both sides.
            for a, b in segments([r[0] for r in rows], pad=0.0):
                part = [r for r in rows if a <= r[0] <= b]
                top = max(part, key=lambda r: r[2])
                a, b = exact_edges(src, a, b, seen_near(part[0][1]), seen_near(part[-1][1]))
                a, b = max(0.0, a - CLIP_PAD_S), b + CLIP_PAD_S
                if b - a < CLIP_MIN_S:
                    a = max(0.0, (a + b - CLIP_MIN_S) / 2)
                    b = a + CLIP_MIN_S
                # 9:16 crop centred on the face, in original pixels.
                cx = float(np.mean([(r[1].box[0] + r[1].box[2] / 2) / r[1].scale for r in part]))
                clip = os.path.join(tmp, f"{uuid.uuid4()}.mp4")
                vf = f"crop='min(iw,ih*9/16)':ih:'max(0,min(iw-min(iw,ih*9/16),{cx:.0f}-min(iw,ih*9/16)/2))':0,scale=-2:1280"
                done = subprocess.run(
                    ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{a:.3f}", "-i", src, "-t", f"{b - a:.3f}", "-vf", vf,
                     "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23", "-c:a", "aac", "-movflags", "+faststart", clip], capture_output=True)
                if done.returncode != 0:
                    continue
                clip_key = f"clips/{uid}/{media['id']}-{int(a * 100)}.mp4"
                with open(clip, "rb") as f:
                    put_bytes(clip_key, f.read(), "video/mp4")
                thumb_key = f"clips/{uid}/{media['id']}-{int(a * 100)}.jpg"
                put_bytes(thumb_key, top[3], "image/jpeg")
                n += store_match(conn, media["id"], uid, top[2], a, b, top[1].original_box(), thumb_key, clip_key)
        return n


MEDIA = """
  select em.id::text, em.kind, em.storage_key, coalesce(em.event_id, em.past_show_id)::text as show_id from event_media em
  where em.storage_key is not null and em.uploaded_at is not null and {where}
"""


def run(media_rows, threshold, user_id=None, job=None) -> int:
    def one(row) -> int:
        media = {"id": row[0], "kind": row[1], "storage_key": row[2], "show_id": row[3]}
        n = 0
        try:
            refs = references(conn, media["show_id"], user_id)
            if refs:
                if user_id is None:
                    conn.execute("update event_media set scan_status = 'scanning' where id = %s", (media["id"],))
                n = (scan_photo if media["kind"] == "photo" else scan_video)(conn, media, refs, threshold)
            if user_id is None:
                conn.execute("update event_media set scan_status = 'done', scanned_at = now() where id = %s", (media["id"],))
        except Exception:  # noqa: BLE001 - one bad file must not stop the rest; no detail is logged
            if user_id is None:
                conn.execute("update event_media set scan_status = 'failed' where id = %s", (media["id"],))
        if job:
            job["done"] += 1
        return n

    # Videos first, files side by side: downloads, decoding and clip cutting overlap; the models take turns (lock).
    ordered = sorted(media_rows, key=lambda r: r[1] == "photo")
    with db() as conn, ThreadPoolExecutor(max_workers=WORKERS) as pool:
        return sum(pool.map(one, ordered))


@app.post("/scan", status_code=202, dependencies=[Depends(auth)])
def scan(body: ScanBody):
    threshold = need_threshold()
    with db() as conn:
        if body.media_ids:
            rows = conn.execute(MEDIA.format(where="em.id = any(%s)"), ([str(m) for m in body.media_ids],)).fetchall()
        elif body.show_id:
            rows = conn.execute(MEDIA.format(where="coalesce(em.event_id, em.past_show_id) = %s"), (body.show_id,)).fetchall()
        else:
            raise HTTPException(status_code=400, detail="media_ids or show_id is required")
    job_id = str(uuid.uuid4())
    job = jobs[job_id] = {"status": "running", "done": 0, "total": len(rows)}

    def work():
        try:
            run(rows, threshold, job=job)
            job["status"] = "done"
        except Exception:  # noqa: BLE001
            job["status"] = "failed"

    threading.Thread(target=work, daemon=True).start()
    return {"job_id": job_id}


@app.post("/scan-user", dependencies=[Depends(auth)])
def scan_user(body: ScanUserBody):
    threshold = need_threshold()
    started = time.time()
    with db() as conn:
        rows = conn.execute(MEDIA.format(where="coalesce(em.event_id, em.past_show_id) = any(%s)"), ([str(s) for s in body.show_ids],)).fetchall()
    matches = run(rows, threshold, user_id=str(body.user_id))
    ms = int((time.time() - started) * 1000)
    print(f"scan-user: {len(rows)} media, {matches} matches, {ms} ms", flush=True)
    # What the caller needs to show the result: one item per moment. Keys are objects in the private bucket.
    with db() as conn:
        found = conn.execute(
            """select m.media_id::text, em.kind, m.score, m.t_start, m.t_end, m.thumb_key, m.clip_key from footage_matches m
               join event_media em on em.id = m.media_id
               where m.user_id = %s and m.media_id = any(%s) and not m.hidden order by m.media_id, m.t_start""",
            (body.user_id, [r[0] for r in rows])).fetchall()
    items = [{"media_id": r[0], "kind": r[1], "score": round(float(r[2]), 3), "t_start": float(r[3]), "t_end": float(r[4]),
              "thumb_key": r[5], "clip_key": r[6]} for r in found]
    return {"matches": matches, "ms": ms, "items": items}


@app.get("/jobs/{job_id}", dependencies=[Depends(auth)])
def job_status(job_id: str):
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="job not found")
    return job
