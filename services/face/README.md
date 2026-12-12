# face-service

Opt-in footage finder: finds a fan in the photos and video of a show they were at. Private service; only the API
calls it, with `X-Internal-Key`.

- Models: OpenCV Zoo YuNet (detector) and SFace (recognizer). No InsightFace packs.
- A face is compared only with fans who opted in and hold a ticket for that event or attended that past show.
- Embeddings are stored only for an enrolled fan's own selfie. Faces that match nobody are never stored.

## Before switching it on: choose the threshold

`FACE_THRESHOLD` is not set by default, and scanning answers 503 until it is. Get the number from the harness, on
the team's own photos:

    python -m venv .venv && .venv/bin/pip install -r requirements.txt
    # eval/refs/<person>/*.jpg (3 selfies each), eval/event/* (about 30 photos, one clip), eval/truth.csv
    .venv/bin/python eval/run.py --dir eval

Ship only when it prints SEPARABLE with a gap of 0.10 or more. Then set `FACE_MODEL=sface` and `FACE_THRESHOLD` on
the `face` service.

## Variables

`FACE_INTERNAL_KEY`, `FACE_MODEL`, `FACE_THRESHOLD`, `DATABASE_URL`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, `S3_REGION`.
