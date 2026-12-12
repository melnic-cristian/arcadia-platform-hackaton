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

import boto3
import cv2
import numpy as np
import psycopg
from botocore.config import Config
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel

from pipeline import Pipeline, decode, segments, similarity, video_frames

MODEL = os.environ.get("FACE_MODEL", "sface")
THRESHOLD = float(os.environ["FACE_THRESHOLD"]) if os.environ.get("FACE_THRESHOLD") else None
KEY = os.environ.get("FACE_INTERNAL_KEY", "")
MAX_REFS = 3

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
pipe = Pipeline()
lock = threading.Lock()   # OpenCV models are not safe to call from two threads at once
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
        config=Config(s3={"addressing_style": "virtual"}, request_checksum_calculation="when_required", response_checksum_validation="when_required"),
    )


BUCKET = lambda: os.environ["S3_BUCKET"]  # noqa: E731


def get_bytes(key: str) -> bytes:
    return s3().get_object(Bucket=BUCKET(), Key=key)["Body"].read()


def put_bytes(key: str, data: bytes, content_type: str) -> None:
    s3().put_object(Bucket=BUCKET(), Key=key, Body=data, ContentType=content_type)


def need_threshold() -> float:
    if MODEL != "sface":
        raise HTTPException(status_code=503, detail="only the sface model is built in this service")
    if THRESHOLD is None:
        # The threshold comes from the test harness on the team's own photos. It is never guessed.
        raise HTTPException(status_code=503, detail="FACE_THRESHOLD is not set")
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
    return {"ok": True, "model": MODEL, "threshold": THRESHOLD}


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
            conn.execute(
                "insert into face_references (user_id, model, embedding, quality, source_key) values (%s, %s, %s, %s::jsonb, %s)",
                (body.user_id, MODEL, face.embedding.tolist(),
                 '{"faceWidth": %d, "blur": %.1f, "detScore": %.3f}' % (face.width / face.scale, face.blur, face.det_score), key))
            results.append({"key": key, "ok": True})
        # Keep the newest three.
        conn.execute(
            "delete from face_references where user_id = %s and id not in (select id from face_references where user_id = %s order by created_at desc limit %s)",
            (body.user_id, body.user_id, MAX_REFS))
        n = conn.execute("select count(*) from face_references where user_id = %s", (body.user_id,)).fetchone()[0]
    return {"results": results, "references": n}


ELIGIBLE = """
  select u.id, r.embedding from users u join face_references r on r.user_id = u.id and r.model = %(model)s
  where u.footage_opt_in and u.deleted_at is null and (%(user)s::uuid is null or u.id = %(user)s::uuid)
    and (exists (select 1 from tickets t where t.user_id = u.id and t.event_id = %(show)s and t.status <> 'cancelled')
      or exists (select 1 from past_attendance pa where pa.user_id = u.id and pa.show_id = %(show)s))
"""


def references(conn, show_id, user_id=None) -> dict:
    """user id → list of reference embeddings, for fans who may be searched in this show."""
    out: dict = {}
    for uid, emb in conn.execute(ELIGIBLE, {"model": MODEL, "show": show_id, "user": user_id}).fetchall():
        out.setdefault(str(uid), []).append(np.asarray(emb, dtype=np.float32))
    return out


def best_user(face, refs: dict, threshold: float):
    """The one fan this face matches best, if the score clears the threshold."""
    best, score = None, -1.0
    for uid, embs in refs.items():
        s = max(similarity(face.embedding, e) for e in embs)
        if s > score:
            best, score = uid, s
    return (best, score) if best is not None and score >= threshold else (None, score)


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


def scan_photo(conn, media, refs, threshold, cache) -> int:
    img = decode(get_bytes(media["storage_key"]))
    if img is None:
        return 0
    if media["id"] not in cache:
        with lock:
            cache[media["id"]] = pipe.faces(img)
    small, _ = pipe.resize(img)
    n = 0
    for face in cache[media["id"]]:
        uid, score = best_user(face, refs, threshold)
        if not uid:
            continue
        key = f"clips/{uid}/{media['id']}-thumb.jpg"
        put_bytes(key, thumb(small, face.box), "image/jpeg")
        n += store_match(conn, media["id"], uid, score, 0, 0, face.original_box(), key, None)
    return n


def scan_video(conn, media, refs, threshold, cache) -> int:
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, "in" + os.path.splitext(media["storage_key"])[1])
        s3().download_file(BUCKET(), media["storage_key"], src)
        if media["id"] not in cache:
            frames = []
            for t, frame in video_frames(src, 2.0):
                with lock:
                    found = pipe.faces(frame)
                if found:
                    frames.append((t, found, pipe.resize(frame)[0] if len(frames) % 4 == 0 else None))
            cache[media["id"]] = frames
        hits: dict = {}   # user → [(t, face, score, frame)]
        for t, found, frame in cache[media["id"]]:
            for face in found:
                uid, score = best_user(face, refs, threshold)
                if uid:
                    hits.setdefault(uid, []).append((t, face, score, frame))
        n = 0
        for uid, rows in hits.items():
            for a, b in segments([r[0] for r in rows]):
                part = [r for r in rows if a <= r[0] <= b]
                top = max(part, key=lambda r: r[2])
                # 9:16 crop centred on the face, in original pixels.
                cx = float(np.mean([(r[1].box[0] + r[1].box[2] / 2) / r[1].scale for r in part]))
                clip = os.path.join(tmp, f"{uuid.uuid4()}.mp4")
                vf = f"crop='min(iw,ih*9/16)':ih:'max(0,min(iw-min(iw,ih*9/16),{cx:.0f}-min(iw,ih*9/16)/2))':0,scale=-2:1280"
                done = subprocess.run(
                    ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{a:.2f}", "-i", src, "-t", f"{max(1.0, b - a):.2f}", "-vf", vf,
                     "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-c:a", "aac", "-movflags", "+faststart", clip], capture_output=True)
                if done.returncode != 0:
                    continue
                clip_key = f"clips/{uid}/{media['id']}-{int(a * 10)}.mp4"
                with open(clip, "rb") as f:
                    put_bytes(clip_key, f.read(), "video/mp4")
                thumb_key = None
                shot = next((r for r in part if r[3] is not None), None)
                if shot:
                    thumb_key = f"clips/{uid}/{media['id']}-{int(a * 10)}.jpg"
                    put_bytes(thumb_key, thumb(shot[3], shot[1].box), "image/jpeg")
                n += store_match(conn, media["id"], uid, top[2], a, b, top[1].original_box(), thumb_key, clip_key)
        return n


MEDIA = """
  select em.id::text, em.kind, em.storage_key, coalesce(em.event_id, em.past_show_id)::text as show_id from event_media em
  where em.storage_key is not null and em.uploaded_at is not null and {where}
"""


def run(media_rows, threshold, user_id=None, job=None) -> int:
    total, cache = 0, {}
    with db() as conn:
        for row in media_rows:
            media = {"id": row[0], "kind": row[1], "storage_key": row[2], "show_id": row[3]}
            try:
                refs = references(conn, media["show_id"], user_id)
                if refs:
                    if user_id is None:
                        conn.execute("update event_media set scan_status = 'scanning' where id = %s", (media["id"],))
                    total += (scan_photo if media["kind"] == "photo" else scan_video)(conn, media, refs, threshold, cache)
                if user_id is None:
                    conn.execute("update event_media set scan_status = 'done', scanned_at = now() where id = %s", (media["id"],))
            except Exception:  # noqa: BLE001 - one bad file must not stop the rest; no detail is logged
                if user_id is None:
                    conn.execute("update event_media set scan_status = 'failed' where id = %s", (media["id"],))
            if job:
                job["done"] += 1
    return total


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
    return {"matches": matches, "ms": ms}


@app.get("/jobs/{job_id}", dependencies=[Depends(auth)])
def job_status(job_id: str):
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="job not found")
    return job
