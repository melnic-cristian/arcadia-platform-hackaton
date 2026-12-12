# face-service

Opt-in footage finder: finds a fan in the photos and video of a show they were at. Private service; only the API
calls it, with `X-Internal-Key`.

- Models: OpenCV Zoo YuNet (detector) and SFace (recognizer). No InsightFace packs.
- A face is compared only with fans who opted in and hold a ticket for that event or attended that past show.
- Embeddings are stored only for an enrolled fan's own selfie. Faces that match nobody are never stored.

## Before switching it on: choose the threshold

`FACE_THRESHOLD` is not set by default, and scanning answers 503 until it is. Get the number from the harness, on
the team's own photos:

    python3.11 -m venv .venv && .venv/bin/pip install -r requirements.txt
    # <folder>/refs/<person>/*.jpg (3 selfies each), <folder>/event/* (about 30 photos, one clip), <folder>/truth.csv
    .venv/bin/python eval/run.py --dir <folder>                      # SFace
    .venv/bin/python eval/run.py --dir <folder> --models sface,auraface   # also AuraFace (pip install onnxruntime)

It writes `report.html` (thumbnails, never committed) and `report.json`, and prints `FACE_MODEL` and `FACE_THRESHOLD`
only when a model is separable with a gap of 0.10 or more. JPEG, PNG and iPhone HEIC photos; MP4 and MOV clips.

## Checks without faces

    .venv/bin/python tests/consent_test.py

Runs against a local API, face-service, database and bucket only (it refuses anything else): keys, opt-in, roles,
who is eligible for a show, counts-only for Management, and that deleting or opting out removes rows and objects.

## Variables

`FACE_INTERNAL_KEY`, `FACE_MODEL` (one model, or a cascade such as `sface+auraface`: the first filters, the last
decides), `FACE_THRESHOLD` (for the deciding model), `FACE_PREFILTER` (for the filter, cascade only), `DATABASE_URL`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, `S3_REGION`. Optional: `S3_ADDRESSING` (`virtual` by default, `path` for stores that need it).

## Matching lab (temporary)

    .venv/bin/uvicorn dev.lab:app --host 127.0.0.1 --port 8109

A local page (`dev/lab.py`, `dev/lab.html`) that shows every face in a photo or clip with its size, sharpness, both
scores and the decision, with sliders for the two thresholds. No database, no bucket, nothing stored; never deployed.
