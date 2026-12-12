# Workstream: face (face-service + footage API + footage screens)

Opt-in footage finder: a fan who opts in adds a selfie; the label's photos and video from a show they attended are
scanned; they get the photos they're in and exact video snippets. The Artist app and Management read the same media.

Read: root `CLAUDE.md`, `docs/spec/{API (§2, §6),FLOWS (5),DATA-MODEL (§6),SEED (§11)}.md`, DESIGN frames: Fan 9:232,
14:459, 14:536, 15:744; Artist 50:792, 53:940, 53:1031.

## 0. Hard rules

1. **Models only**: OpenCV Zoo **YuNet** face detector (MIT) and **SFace** recognizer (Apache-2.0); optional
   **AuraFace v1** (Apache-2.0) via onnxruntime. **Never** InsightFace's pretrained packs (buffalo_l, antelopev2) or
   SCRFD — their licences are non-commercial.
2. **Consent**: only fans with `footage_opt_in` **and** a ticket for that event or an attendance row for that past
   show are searched. Never store an embedding of a face that didn't match an opted-in fan. Deleting the selfie deletes
   references, matches and clip objects.
3. **Demo media**: only photos and video of people who agreed (the team). Hackathon rules on personal data and filming.
4. Model and threshold come from the test harness on the team's own photos. Don't guess them.

## 1. First hour: test harness (build it, run it, report)

`services/face/eval/` — a CLI that:
- enrols `refs/<person>/*.jpg` (3 selfies per person; exactly one face each, else report the file);
- scans `event/` photos and videos (videos sampled at 2 fps);
- reads `truth.csv` (`file,people` with people separated by `;`);
- for each face found: YuNet detect (resize so the longest side ≤ 2400 px; skip faces < 60 px wide; blur check
  variance of Laplacian ≥ 40), SFace `alignCrop` + feature, cosine similarity vs each person's best reference;
  optionally the same with AuraFace (RGB, (x − 127.5) / 127.5, NCHW);
- reports per model: max score per person per file, whether matches and non-matches are **separable**, the gap, and a
  suggested threshold (midpoint of the gap if separable, else best F1 over 0.10–0.95); writes `report.html` with
  thumbnails;
- downloads the ONNX models from the OpenCV Zoo GitHub repository on first run.

Shooting guide for the team: 3 selfies each (front, slight left, slight right, good light); ~30 concert-style photos
(15 clear, 8 hard: far, side, low light; 7 without the demo person); one 20–40 s clip. Safe to ship = separable and
gap ≥ 0.10. Give your human `FACE_MODEL` and `FACE_THRESHOLD` with the report before building on them.

## 2. face-service (Python 3.11, FastAPI)

- Dockerfile: python slim, `opencv-python-headless`, `numpy`, `onnxruntime` (if AuraFace), `boto3`, `psycopg`,
  `ffmpeg` (apt). Models downloaded at **build** time into the image. No public domain; every route requires
  `X-Internal-Key`.
- Endpoints (API §6). Pipeline as the harness. Video: 2 fps, merge matched frames < 2 s apart into segments, pad ±2 s,
  cut a 9:16 clip centred on the face with ffmpeg, upload to `clips/<user_id>/`, store `clip_key`, `thumb_key`.
- Enrol gate: exactly one face, width ≥ 120 px, blur ≥ 40; problems in words a fan understands ("Face too small —
  move closer", "Two faces in the photo — take it alone", "Too dark or blurry — try again in better light").
- `scan-user` for the showcase set (≈ 30 photos + 1 clip) must finish in < 15 s on Railway CPU: cache face detections
  per media item (detections, not embeddings of non-matching people — keep detections in memory only for the job).

## 3. API footage module (`apps/api/src/footage/`)

Routes API §2. Upload: presigned PUT to `media/<showId>/<mediaId>.<ext>`; complete → `event_media` →
`footage.uploaded` → if opted-in holders/attendees exist → `/scan` (background) → on completion `footage.scanned`
(count only) + per fan `footage.match` + inbox item kind footage ("We found you in N moments · From <artist> live at
<venue>"). Signed GET URLs 15 minutes. Seed (SEED §11): clip placeholders + the showcase past show + team attendance.
Reset hook: delete the team's references, matches and clips.

## 4. Screens (with the owners of each app)

- Fan: Photo opt-in (9:232) from Profile → Privacy & face data (15:744: on/off, replace photo, delete my face data),
  selfie via the camera (`react-native-image-picker` with the front camera on phones; a file input with
  `capture="user"` on web, in a `.web.tsx` variant), Moments (14:459) grouped by
  show, Moment player (14:536) with "AI-matched" and "Not you? Remove this moment".
- Artist: Footage (50:792 / 53:940) shows list, clips grid with AI picks, clip preview (53:1031), Download / Copy
  caption, privacy note "Crowd faces are blurred unless the fan opted in to the Fan app footage finder."
- Management: Event page → Footage tab (upload, scan status, matched count only).

## 5. Acceptance

- Harness: separable with the chosen model/threshold; no false matches on the photos without the demo person.
- `scan-user` < 15 s on Railway (log `ms`).
- After deleting the selfie: no `face_references` / `footage_matches` rows and no clip objects for that user.
- Management sees counts only; the Artist sees clips; a fan sees only their own matches.
