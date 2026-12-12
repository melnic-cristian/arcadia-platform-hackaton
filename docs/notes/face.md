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
