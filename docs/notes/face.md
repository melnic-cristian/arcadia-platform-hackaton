# Footage and face-service: where the code differs from the spec

Written by the backend session.

- **Not switched on.** `FACE_THRESHOLD` is not set anywhere. The harness (`services/face/eval/run.py`) has not been run
  on the team's photos, so no threshold was chosen; scanning answers 503 until one is set on the `face` service. With
  storage or the face service missing, `POST /fan/footage/face` answers `{ enrolled: false, problem }` and
  `GET /fan/footage` has `available: false`.
- **Not tested on real faces.** Checked locally: the models download and run, the enrol gate rejects a photo without
  a face, key, threshold and consent guards answer as written, empty scans finish. Matching, video cutting with ffmpeg
  and the 15 s limit are untested until the team's photos exist.
- **SFace only.** AuraFace is not built. `FACE_MODEL` other than `sface` makes scanning answer 503.
- **Consent is checked twice**: in the API before a scan is asked for, and in the service's own SQL (opt-in + ticket or
  attendance for that show).
- **Opting out deletes** references, matches, cut clips and selfies, the same as "delete my face data".
- **A rejected selfie is not kept.** The newest three accepted ones are.
- **"Not you?"** hides the match for good (`footage_matches.hidden`); a later scan does not bring it back.
- **Extra.** `FanFootage.available`; `Clip.kind`; `GET /management/shows` (shows that can take media, for the
  Footage tab); `event_media.uploaded_at` (a row exists from `upload-url`, and is listed after `complete`).
- **Extra route.** `DELETE /management/media/:id` removes an uploaded file with its matches and cut clips.
- **Showcase show** "Arcadia showcase · București · 11 Dec 2026" (Mira Vale): the team fans and the demo fan attended.
- **Reset** deletes every face reference, match, selfie and cut clip. Uploaded show media stays.
- **Artist photo** upload uses the same bucket (`artists/<id>/`).

## Face session, 12 Dec (branch `ws/face`, local only)

### State (14:20)

- **Harness ran on the team's own photos** (1 person, 1 selfie, 5 files with them, 4 usable files without, about 130
  other faces). Both models separate the person from everyone else:
  SFace lowest match 0.460 / highest non-match 0.331 (gap 0.130); AuraFace 0.560 / 0.204 (gap 0.356).
  Report: `team-photos/report.html` (local, never committed).
- **Chosen, with the human's OK: a cascade.** `FACE_MODEL=sface+auraface`, `FACE_THRESHOLD=0.382` (AuraFace decides),
  `FACE_PREFILTER=0.25` (SFace filters). SFace runs on every face; only faces scoring at least 0.25 against a fan are
  embedded with AuraFace, and the AuraFace score alone decides. On the set: every true match kept (lowest SFace score
  of one is 0.391), 9 of 131 other faces reach the slow model. The harness prints all three values.
- **Selfie → moments, end to end, local:** 8 files (7 photos up to 12 MP, one 20 s 1080p clip): 4 correct moments,
  0 wrong, `scan-user` 9.7–11.9 s over four runs, first moment visible after 2–3 s. One miss: a 720 px copy where
  every face is under 60 px.
- `services/face/tests/consent_test.py`: 32 checks pass (no real faces involved).
- `services/face/dev/index.html`: a local test page for selfie → moments, with a timer. Not the Fan app, never deployed.

Where the code differs from the spec, and why:
- Face size (60 px) is judged in the photo's own pixels and the face is cut from the full-size photo; detection still
  runs on a copy of at most 2400 px. With "60 px after resize" a 12 MP group shot lost the person (44 px).
- Two recognizers instead of one (above). A fan needs a reference for both; one selfie writes two `face_references`
  rows (one per model), and the API counts selfies, not rows.
- Clips are cut from the first to the last frame the fan is matched in, found to the frame, with no padding by
  default (`CLIP_PAD_S`, the spec said ±2 s). Asked for by the human on 12 Dec. `scan-user` with this: 11.0–12.8 s.
- `scan-user` now also returns the moments (`items`); the contract for callers is `services/face/API.md`.
- `scan-user` scans up to three files side by side and decodes video ahead of detection; clips are cut with x264
  `ultrafast`.
- `boto3` is now `>=1.36`: the storage client's checksum settings do not exist in 1.35, so every download in the
  service failed (the API hid it as "could not check the photo").
- AVIF uploads are refused by the API (JPEG/PNG/MP4/MOV only); HEIC is not decoded by the service.

### Running it locally (nothing on Railway)

- Postgres database `arcadia_face` on this machine; API on port 3007 (`apps/api/.env`); face-service on
  `127.0.0.1:8107` (`services/face/.env`, Python 3.11 venv, ffmpeg from Homebrew); files in MinIO on
  `127.0.0.1:9000`, bucket `arcadia-media`, started with `MINIO_DOMAIN=localhost` so the same virtual-host style
  addresses work as in production. All `.env` files and `.local/` are git-ignored.
- `SCOUT_CRON_ENABLED=false` locally so this API does not call outside providers.

### What deploying needs (for the platform session and its human; nothing here has been done)

Service `face`:
- Source: Dockerfile `services/face/Dockerfile`, build context / root directory `services/face`. Models are fetched
  from the OpenCV Zoo GitHub repository during the image build, so the build needs outbound internet; the running
  service does not.
- Start: the Dockerfile's own command (uvicorn on host `::`, port `$PORT`). Host `::` matters: Railway's private
  network is IPv6.
- Networking: **private only, no public domain.** Give it a fixed `PORT` (for example 8000) so the API's address is
  stable: `http://face.railway.internal:<PORT>`.
- Health check path `/health` (needs no key; returns `{ ok, model, threshold, prefilter }`, no secrets).
- **One replica.** Scan jobs and their progress live in memory. Auto-deploy off, like `api`.
- Variables on `face`: `FACE_INTERNAL_KEY`, `FACE_MODEL`, `FACE_THRESHOLD`, `FACE_PREFILTER`, `PORT`, `DATABASE_URL` (reference to
  Postgres), `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` (references to the
  bucket). Optional `S3_ADDRESSING=path` if the bucket does not accept virtual-host style addresses.
- Variables on `api`: `FACE_SERVICE_URL` (the private address above), `FACE_INTERNAL_KEY` (the **same** value as on
  `face`), the same five `S3_*` references, `TEAM_FAN_EMAILS`.
- Values from the harness: `FACE_MODEL=sface+auraface`, `FACE_THRESHOLD=0.382`, `FACE_PREFILTER=0.25`. Without
  `FACE_THRESHOLD` (or, for a cascade, `FACE_PREFILTER`) the service runs and answers health, and refuses to scan.
- The image now holds AuraFace too (about 250 MB, fetched from Hugging Face `fal/AuraFace-v1` during the build) and
  `onnxruntime`. Give the service at least 1 GB of memory.

To check on the day of the deploy (not verified locally, because local uses MinIO):
- The bucket must allow a browser `PUT` from the Management web origin (CORS on the bucket), or uploads from the
  Footage tab fail while everything else works.
- Whether the bucket wants virtual-host or path style addresses (`S3_ADDRESSING` on `face`; the API's storage helper
  in `apps/api/src/core/storage.ts` has no such switch yet — platform's file).
- `scan-user` time on Railway CPU. About 10 s on this Mac for 8 files; Railway's shared CPU will be slower and has
  to be measured there. If it is over 15 s: sample video at 1 frame a second, or lower `WORKERS`/raise CPU.

### Open issues

- The threshold rests on one person and one selfie. Two more teammates (3 selfies each) would show whether it holds.
- Consent of the other people in the test photos is not confirmed; the photos and report stay on this machine.
- Fan / Artist / Management apps and `packages/ui` are not in this repo yet, so the footage screens have nowhere to
  live; the local test page stands in until they exist.
- A fan enrolled under one model is skipped after a model change until they retake the selfie.
- Another session committed the first footage draft on `init-project` (f0482bd). `ws/face` is based on it. If that
  session keeps editing `services/face/` or `apps/api/src/footage/`, the two will diverge.

## Integration into the main repo (12 Dec, evening)

- `services/face` is now the face session's scanner (cascade SFace → AuraFace, exact clip edges, `scan-user` returns
  the moments, boto3 fix). Its contract is `services/face/API.md`. The working copy it came from (`face-matching/`) is
  git- and Railway-ignored.
- API fixes found in the end-to-end test:
  - `complete` asked for `/scan` before marking the file uploaded, so the service found 0 files and the row stayed
    `queued`. The row is now marked uploaded first.
  - After a fan's selfie scan (`scan-user`), files of those shows that were still `none` become `done`: every enrolled
    fan who was there has been compared with them. Management no longer shows "No opted-in fans yet" for them.
  - Selfies are counted, not reference rows (one selfie writes one row per model).
- Management web has the Footage tab (FLOWS §5; no Figma frame): pick a show, upload photos/clips, scan status and
  the number of fans found (never who), remove a file.
- Local end to end on the main database (scanner on 8118, own MinIO on 9010): 9 files uploaded, selfie accepted in
  0.4 s, first moments in the Fan app after 3.6 s, scan-user 11.7 s, 3 of 4 usable files with the person found
  (the 720 px copy is missed, as expected), 0 false matches; a file uploaded after the selfie is scanned through
  `/scan` and found.
- Resend (invite e-mails) was removed from the API on the human's request; invites stay link + QR code on the page.
