# face-service: contract for callers

A private HTTP service. One caller is expected (the API's footage module); nothing in it is specific to that caller
beyond the tables and bucket named below. Everything needed to build and run it is in this folder:
`Dockerfile`, `requirements.txt`, `pipeline.py`, `app.py`. `eval/`, `tests/` and `dev/` are tools and are not in the image.

## Calling it

- Base address: private network only, for example `http://face.railway.internal:<PORT>`. No public address.
- Every route except `/health` needs the header `X-Internal-Key: <FACE_INTERNAL_KEY>`; otherwise `401`.
- JSON in, JSON out. Ids are UUIDs.

| Route | Purpose |
|---|---|
| `GET /health` | `{ ok, model, threshold, prefilter }`. No key needed, no secrets in it. |
| `POST /enroll` | Check a fan's selfie and keep its embeddings. |
| `POST /scan-user` | Look for one fan in the media of their shows. Waits and answers with the moments. |
| `POST /scan` | Look for every eligible fan in new media. Answers `202` at once with a job id. |
| `GET /jobs/{job_id}` | Progress of a `/scan` job. |

### POST /enroll

    { "user_id": "…", "keys": ["faces/<user_id>/<file>.jpg"] }
    → { "results": [{ "key": "…", "ok": true } | { "key": "…", "ok": false, "problem": "Face too small — move closer" }],
        "references": 1 }

- `403` if the fan has not opted in. A key outside the fan's own `faces/<user_id>/` folder is refused.
- `problem` is a sentence a fan can read. The caller deletes a refused photo.
- At most the three newest selfies are kept.

### POST /scan-user

    { "user_id": "…", "show_ids": ["…"] }
    → { "matches": 4, "ms": 10966,
        "items": [{ "media_id": "…", "kind": "photo" | "video", "score": 0.565, "t_start": 15.4, "t_end": 18.5,
                    "thumb_key": "clips/<user_id>/….jpg", "clip_key": "clips/<user_id>/….mp4" | null }] }

- `items` is everything currently found for that fan in those shows (moments the fan removed are left out).
- For a video there is one item per appearance; `clip_key` is the cut clip and `t_start`/`t_end` are its place in
  the source, in seconds. For a photo `t_start = t_end = 0` and `clip_key` is null (the photo itself is the media).
- Keys are objects in the private bucket; the caller signs URLs for them.
- `503` while `FACE_THRESHOLD` (or `FACE_PREFILTER` for a cascade) is not set.

### POST /scan and GET /jobs/{job_id}

    { "media_ids": ["…"] }   or   { "show_id": "…" }      → 202 { "job_id": "…" }
    GET /jobs/<job_id>                                     → { "status": "running" | "done" | "failed", "done": 3, "total": 8 }

Jobs live in memory: run one replica, and a restart forgets running jobs (the media rows keep their `scan_status`).

## How a video becomes a clip

1. Frames are sampled at 2 a second and every usable face is compared with the eligible fans.
2. Matched samples less than 2 s apart are one appearance.
3. Each appearance is sharpened to the frame: a search through the frames just before the first matched sample and
   just after the last one finds the first and the last frame where the fan is matched.
4. The clip is cut from exactly that span (`CLIP_PAD_S` seconds can be added on both sides, default 0; a span under
   1 s is widened to 1 s), cropped 9:16 around the face, 1280 px high, H.264 + AAC.

Only the clip, a thumbnail and a `footage_matches` row are written. Where the match flickers from frame to frame the
edge can be a frame or two off.

## What it reads and writes

- Postgres (`DATABASE_URL`): reads `users`, `tickets`, `past_attendance`, `event_media`, `face_references`; writes
  `face_references`, `footage_matches`, `event_media.scan_status`.
- Bucket (`S3_*`): reads `faces/<user_id>/…` and the media's `storage_key`; writes `clips/<user_id>/…`.
- A face is compared only with fans who opted in and hold a ticket for, or attended, that show. Embeddings exist only
  for a fan's own selfies; a face in show media that matches nobody is never stored.

## Settings

`FACE_INTERNAL_KEY`, `FACE_MODEL` (`sface+auraface`), `FACE_THRESHOLD`, `FACE_PREFILTER`, `PORT`, `DATABASE_URL`,
`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`; optional `S3_ADDRESSING`
(`virtual` or `path`), `CLIP_PAD_S`.
