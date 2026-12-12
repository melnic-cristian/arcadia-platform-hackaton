"""Matching lab: a local-only page that shows what the face pipeline sees and why a face is or is not a match.

    cd services/face && .venv/bin/uvicorn dev.lab:app --host 127.0.0.1 --port 8109

Temporary and never deployed (the Dockerfile copies only pipeline.py and app.py). It uses the same pipeline as the
service, but no database and no bucket: selfie embeddings live in this process's memory and are gone when it stops;
event files are analysed and thrown away. Unlike the service it runs the slow model on every usable face, so the
page can show what the pre-filter would have skipped.
"""
import base64
import os
import subprocess
import sys
import tempfile
import time

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from pipeline import ENROL_MIN_FACE, MIN_BLUR, MIN_FACE, Pipeline, similarity, video_frames  # noqa: E402

FIRST, FINAL = "sface", "auraface"
VIDEO = {".mp4", ".mov", ".m4v"}
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
pipe = Pipeline((FIRST, FINAL))
people: dict = {}   # name → [{model → embedding}], memory only


def settings() -> dict:
    """Only the two numbers the page needs from the service's local .env; nothing else is read out."""
    out = {"threshold": None, "prefilter": None}
    path = os.path.join(os.path.dirname(HERE), ".env")
    if os.path.exists(path):
        for line in open(path):
            k, _, v = line.strip().partition("=")
            if k == "FACE_THRESHOLD" and v:
                out["threshold"] = float(v)
            if k == "FACE_PREFILTER" and v:
                out["prefilter"] = float(v)
    return out


def read_image(data: bytes):
    """A BGR image judged by its content. What OpenCV cannot read (HEIC, AVIF) goes through macOS `sips`."""
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is not None:
        return img
    with tempfile.TemporaryDirectory() as tmp:
        src, out = os.path.join(tmp, "in"), os.path.join(tmp, "out.jpg")
        with open(src, "wb") as f:
            f.write(data)
        if subprocess.run(["sips", "-s", "format", "jpeg", src, "--out", out], capture_output=True).returncode != 0:
            return None
        return cv2.imread(out)


def b64(img, width: int) -> str:
    h, w = img.shape[:2]
    if w > width:
        img = cv2.resize(img, (width, round(h * width / w)), interpolation=cv2.INTER_AREA)
    return base64.b64encode(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 72])[1].tobytes()).decode()


def analyse(img, width: int) -> dict:
    """Every face in one image: gates, both scores against every enrolled person, and how long each step took."""
    t0 = time.time()
    found = pipe.faces(img, keep_all=True, models=(FIRST,))
    t1 = time.time()
    small, _ = pipe.resize(img)
    H, W = small.shape[:2]
    faces = []
    for f in found:
        px = f.width / f.scale
        reason = None
        if px < MIN_FACE:
            reason = "small"
        elif f.blur < MIN_BLUR:
            reason = "blurry"
        scores = {}
        if f.embeddings:
            f.embeddings.update(pipe.embed(img, f.row, (FINAL,)))
            for name, refs in people.items():
                scores[name] = {m: round(max(similarity(f.embeddings[m], r[m]) for r in refs), 3) for m in (FIRST, FINAL) if m in f.embeddings}
        x, y, w, h = f.box
        faces.append({"box": [x / W, y / H, w / W, h / H], "widthPx": round(px), "blur": round(f.blur, 1), "det": round(f.det_score, 2),
                      "usable": bool(f.embeddings), "reason": reason, "scores": scores})
    t2 = time.time()
    return {"faces": faces, "detectMs": round((t1 - t0) * 1000), "slowMs": round((t2 - t1) * 1000), "image": b64(small, width),
            "width": img.shape[1], "height": img.shape[0]}


@app.get("/", response_class=HTMLResponse)
def page():
    return open(os.path.join(HERE, "lab.html"), encoding="utf-8").read()


@app.get("/config")
def config():
    return {**settings(), "minFace": MIN_FACE, "minBlur": MIN_BLUR, "enrolMinFace": ENROL_MIN_FACE,
            "people": {n: len(r) for n, r in people.items()}}


@app.post("/selfie")
async def selfie(request: Request, name: str = "persoana"):
    return enrol(await request.body(), name)


def enrol(data: bytes, name: str) -> dict:
    img = read_image(data)
    if img is None:
        raise HTTPException(status_code=400, detail="Nu am putut citi poza.")
    found = pipe.faces(img, min_face=0, min_blur=0.0, keep_all=True)
    face, problem = pipe.enrol_check(img)
    one = found[0] if len(found) == 1 else None
    if not problem:
        people.setdefault(name.strip() or "persoana", []).append(dict(face.embeddings))
    return {"ok": not problem, "problem": problem, "faces": len(found), "faceWidth": round(one.width / one.scale) if one else None,
            "blur": round(one.blur, 1) if one else None, "thumb": b64(pipe.resize(img)[0], 160), "people": {n: len(r) for n, r in people.items()}}


@app.delete("/people")
def clear():
    people.clear()
    return {"people": {}}


@app.post("/file")
async def file(request: Request, name: str = "file"):
    return analyse_file(await request.body(), name)


# ---- shortcut: the team's own test folder on this machine (team-photos/, git-ignored), one click instead of uploads
TEAM = os.path.abspath(os.path.join(HERE, "..", "..", "..", "team-photos"))


def listing(folder: str) -> list:
    return sorted(f for f in os.listdir(folder) if not f.startswith(".") and os.path.isfile(os.path.join(folder, f))) if os.path.isdir(folder) else []


@app.get("/folder")
def folder():
    refs = os.path.join(TEAM, "refs")
    persons = sorted(d for d in os.listdir(refs) if os.path.isdir(os.path.join(refs, d)) and not d.startswith(".")) if os.path.isdir(refs) else []
    return {"refs": {p: listing(os.path.join(refs, p)) for p in persons}, "event": listing(os.path.join(TEAM, "event"))}


def team_file(*parts: str) -> bytes:
    path = os.path.join(TEAM, *[os.path.basename(p) for p in parts])   # names only: nothing outside the folder
    if not os.path.isfile(path):
        raise HTTPException(status_code=404, detail="Fișierul nu există.")
    with open(path, "rb") as f:
        return f.read()


@app.post("/folder/selfie")
def folder_selfie(person: str, name: str):
    return enrol(team_file("refs", person, name), person)


@app.post("/folder/file")
def folder_file(name: str):
    return analyse_file(team_file("event", name), name)


def analyse_file(data: bytes, name: str) -> dict:
    started = time.time()
    if os.path.splitext(name)[1].lower() in VIDEO:
        frames = []
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, "in" + os.path.splitext(name)[1].lower())
            with open(src, "wb") as f:
                f.write(data)
            for t, frame in video_frames(src, 2.0):
                a = analyse(frame, 360)
                if not any(x["usable"] for x in a["faces"]):
                    a["image"] = None   # nothing to look at in this frame; keep the numbers only
                frames.append({"t": round(t, 2), **a})
        if not frames:
            raise HTTPException(status_code=400, detail="Nu am putut citi clipul.")
        return {"name": name, "kind": "video", "frames": frames, "ms": round((time.time() - started) * 1000)}
    img = read_image(data)
    if img is None:
        raise HTTPException(status_code=400, detail="Nu am putut citi fișierul.")
    return {"name": name, "kind": "photo", "frames": [{"t": 0, **analyse(img, 1100)}], "ms": round((time.time() - started) * 1000)}
