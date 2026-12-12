# Scout API: where the code differs from the spec

Written by the backend session.

- **Scores.** The formula (SCOUT-DATA §5) gives Lumen Drift 75, Ilinca Sava 70, Mavi Seren 63, NORVA 57, Petrol Bloom
  48, Tudor Vâlcu 46, Ada Rusu 29, Mavik 23. The spec's examples say about 80 and 72 for the first two. The order is
  the required one; the numbers are what the formula returns for the seeded series, so no "breaking out" (score over
  80) prospect exists in the seed. The Northline keeps its score at signing, 86.
- **Extra fields.** `LogEntry.text` (the line as shown), `ContactMethod.label`, `SignedRow.onboardingDone` and
  `SignedRow.invite.inviteUrl` (for the QR code on the Signed page; null once accepted), `SignResult.onboardingDone`.
- **Extra route.** `POST /scout/prospects/:id/invite/resend` for the "Resend" button on the Signed page. No e-mail is
  sent in the demo; the link and QR code are on the page.
- **Disco's first action** is `log_spike` when the artist is in the pipeline and `add_to_pipeline` when not. Both call
  `POST /scout/spikes/:id/log`, which adds the artist to Discovered first when needed.
- **Outreach is a record only.** `POST …/outreach` stores what the scout did outside the app. Nothing is sent.
- **Providers.** Deezer (no key) builds the pool: artists on public playlists for each market in `SCOUT_MARKETS`, kept
  when they have 300 to 60,000 fans, 120 new per run, 500 at most. YouTube and Last.fm switch on when their key is
  set, and are used for links (`POST /scout/prospects/track`) and re-pointed personas. Spotify, MusicBrainz and the
  Last.fm tag pool are not built. A TikTok link answers `unsupported`.
- **Real numbers, demo history.** The first real value of a metric gets 95 days of generated history behind it, marked
  demo. A growth figure that compares a real value with a demo one is labelled "<provider> · demo history" and
  `demo: true`. A spike needs two real days in a row, so the first real spike can appear on the second daily run.
- **Identities.** Real names are read during a run to compare label text and are never stored, logged or returned.
  `scout_provider_refs` holds provider ids only and is read by `src/scout/job.ts` alone. Release titles, names and
  cities are generated from the provider id with `SCOUT_PSEUDONYM_SECRET` (falls back to a value derived from
  `JWT_SECRET`: set the variable before the first production run, or names change when it is set later).
- **Label check.** A label line that is neither the artist's own name nor a known distributor counts as a label, so
  small independent labels make an artist "likely signed" and hide them from Discover unless "Unsigned only" is off.
  In the first local run 80 of 120 were hidden this way.
- **Daily run.** A timer at the times in `SCOUT_CRON_TIMES` (Europe/Bucharest, comma separated, default `06:00`) when
  `SCOUT_CRON_ENABLED` is `true` (the default); the boot log names the next run; `POST /scout/providers/run`
  starts one by hand and returns at once. A run of 120 new artists takes about 7 minutes.
- **Reset** un-signs today's signings (artist, invite, steps, connections, Artist app user), removes prospects added
  by link, clears pipeline state of pool prospects, and restores the personas' stages, log, watchlist and spike.
  Pool prospects themselves stay.
- **`npm run scout:repoint -- "<persona>" deezer:<id> youtube:<channelId> lastfm:<name>`** saves provider ids for a
  persona. Its real values will not continue the demo series smoothly; use it only if that is wanted on stage.
