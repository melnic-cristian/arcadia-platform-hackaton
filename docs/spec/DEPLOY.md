# Deploy (Railway, from zero)

Owner: platform session, with the human who owns the Railway workspace. Every step that creates or deletes a Railway
resource needs that human's OK. Never print variable values.

## 0. How the platform session drives Railway and Cloudflare

- **Tools**: the Railway CLI (the human runs `railway login` once on the platform laptop) and, if connected, the
  Railway MCP in the Claude Code session. Cloudflare: the human's dashboard, or a Cloudflare API token scoped to **one
  zone, DNS:Edit only**, pasted by the human into the session's local `.env` (never committed, never printed).
- **Everything in code**: the whole Railway setup lives in `.railway/railway.ts` (Railway Infrastructure as Code;
  `npm install railway` in a root `package.json` that holds only this dev dependency — not a workspace). It declares every service (name, root directory, watch paths,
  build/start commands, health check, replicas, public/private networking), the Postgres database, the bucket, all
  non-secret variables and references between services (e.g. `DATABASE_URL`, `FACE_SERVICE_URL`, bucket credentials),
  and custom domains. Secrets are declared as kept-in-Railway values (`preserve()`), so the file holds no secret.
  Workflow: `railway config plan` → read the plan with the human (it must not show deletes they didn't ask for) →
  `railway config apply`. Note: Railway's older `railway.json`/`railway.toml` "Config as Code" is deprecated — use
  `.railway/railway.ts` only.
- **Rebuild from nothing** (project deleted, or a second environment): create an empty project (human OK), `railway
  link` to it, `railway config apply`, the human re-enters the secrets in the dashboard (list in §4), redeploy. The
  database starts empty and the API seeds it on first boot, so a rebuilt project comes back with the full demo story
  in ~5 minutes. Practise this once before Sync 2 on a throwaway environment if time allows.
- **Look things up by name, not id.** Ids below are as of 12 Dec 09:20; if the project is recreated they change.

## 1. Project (Phase 0, first hour)

1. Use the Railway project named **Arcadia** in workspace "Cristian Melnic's Projects" (id
   `267dce05-15bf-41ae-9114-d89b0b05dcce`, environment **production** `496ed0bc-938b-439b-a757-dcabc6b050ea`; empty on
   12 Dec 09:20). If it doesn't exist any more, create it with that name (human OK) and continue — §0 rebuilds
   everything. Do not create a second project. **Never touch the old project `robust-caring`** (pre-event build): don't read its variables, don't reuse its
   database, bucket, services or domains, don't delete it. If the team wants the custom domain `api.regpillar.com` on
   the new API, the human moves it at the end (it is attached to the old project's api today).
2. Write `.railway/railway.ts` with: **Postgres** (daily backup schedule), a **Bucket** `arcadia-media`
   (S3-compatible, credentials exposed as reference variables), and the services in §2. Plan, review, apply.
3. Connect the GitHub repo (one repo for everything). Every service below deploys from `main` with its own **root
   directory and watch paths**, so a merge only rebuilds the project that changed. Auto-deploy **off** for `api` and `face` (the platform session deploys them on purpose);
   **on** for the four web services.

## 2. Services

| Service | Source | Build | Start | Public domain | Health |
|---|---|---|---|---|---|
| `api` | root `apps/api`, watch `apps/api/**`, `packages/contracts/**` | `npm ci && npm run build` | `npm run start` (applies migrations, runs seeds, listens on `$PORT`) | yes (`api-…up.railway.app`; optional custom domain) | `/api/health` |
| `face` | `services/face/Dockerfile` | Docker (models downloaded at build) | `uvicorn app:app --host 0.0.0.0 --port $PORT` | **no** (private networking only) | `/health` |
| `web-fan` | root `apps/fan/fan-web`, watch `apps/fan/fan-web/**`, `apps/fan/shared/**`, `packages/**` | `npm ci && npm run build` (Vite; env `VITE_API_URL`) | static server with SPA fallback on `dist` (e.g. `npx serve -s dist -l $PORT`) | yes | `/` |
| `web-management` | `apps/management` | same | same | yes | `/` |
| `web-scout` | `apps/scout` | same | same | yes | `/` |
| `web-artist` | `apps/artist/artist-web` | same | same | yes | `/` |

1 replica each. The API runs migrations on boot, so only one replica. Health checks enabled with a 120 s timeout
(the first seed takes ~1–2 minutes).

## 3. Mobile builds

- **During the day**: simulators/emulators and phones on a cable — `npm run ios` / `npm run android` with Metro on
  the session laptop (phone and laptop on the same network, or `adb reverse` for Android). Each laptop that builds iOS
  needs Xcode and CocoaPods; Android needs Android Studio + JDK 17. Do this setup before H0.
- **For the demo (from Sync 3)**: **release builds** pointed at production, installed on the demo phones: Android APK
  (`./gradlew assembleRelease`, debug keystore is fine) and iOS via Xcode to a cable-connected iPhone (Release scheme,
  free or team provisioning). Release builds bundle the JS, so they don't need Metro or the laptop on stage.
- If the venue network blocks the dev server or tunnel: open the web version of the same app on the phone. Same
  screens, same data.

## 4. Variables (names only; values set in Railway by the human)

`api`: `DATABASE_URL` (reference), `JWT_SECRET`, `CORS_ORIGINS` (comma list of the web origins; `*` until
the web URLs exist), `DEMO_NOW` (optional), `DEMO_RESULTS_SPEED` (default 3600),
`ANTHROPIC_API_KEY`, `DISCO_MODEL`, `MANAGER_EMAIL`, `MANAGER_PASSWORD`, `SCOUT_EMAIL`, `SCOUT_PASSWORD`,
`ARTIST_DEMO_EMAIL`, `ARTIST_DEMO_PASSWORD`, `FAN_DEMO_EMAIL`, `FAN_DEMO_PASSWORD`, `TEAM_FAN_EMAILS`, `ARTIST_APP_URL`
(public URL of web-artist, used in invite links), `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`,
`S3_REGION` (references to the bucket), `FACE_SERVICE_URL` (private URL of `face`), `FACE_INTERNAL_KEY`,
`SCOUT_PSEUDONYM_SECRET`, `SCOUT_MARKETS` (default RO,MD), provider keys `YOUTUBE_API_KEY`, `LASTFM_API_KEY`,
`SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `IG_USER_ID`, `IG_ACCESS_TOKEN`, `CHARTMETRIC_REFRESH_TOKEN`,
`SOUNDCHARTS_APP_ID`, `SOUNDCHARTS_API_KEY`, `MUSICBRAINZ_USER_AGENT` (app name + contact e-mail).
`face`: `FACE_INTERNAL_KEY`, `FACE_MODEL` (sface | auraface), `FACE_THRESHOLD`, `DATABASE_URL`, bucket variables.
Web services: `VITE_API_URL` (build time). Native apps: `API_URL` in each app's git-ignored `.env`
(react-native-config), production value for release builds.
Locally: `.env` files per app, git-ignored, values copied by hand from a password manager — never from chat.

Demo credentials live in a password manager / a local file outside the repo, not in docs or commits.

## 4a. Custom domains with Cloudflare (optional — Railway URLs are enough for the demo)

Do it in Phase 1, not on the last evening: DNS can take time to propagate and certificates need a few minutes.

1. Choose the names on the team's domain (`<domain>`, e.g. the domain already used by the team — the human decides):
   `api.<domain>`, `fan.<domain>`, `manage.<domain>`, `scout.<domain>`, `artist.<domain>`.
2. Add each as a custom domain on its Railway service (in `.railway/railway.ts`, then apply). Railway shows the
   **CNAME target** for each (and any verification record it asks for).
3. In Cloudflare (zone `<domain>`): one **CNAME** per name → its Railway target. Start with **DNS only (grey cloud)**:
   Railway issues the certificate and there is nothing else to configure. If the team wants Cloudflare's proxy (orange
   cloud): set SSL/TLS mode to **Full** (never "Flexible" — it causes redirect loops), and Railway will show
   "Cloudflare proxy detected" with a green cloud. Don't proxy anything that isn't HTTP.
4. Wait for Railway's green check on each domain. Then update, in this order: API variable `CORS_ORIGINS` (the four
   web origins), `ARTIST_APP_URL` (invite links), web services' build variable `VITE_API_URL`, and rebuild the four web
   services (the API URL is baked in at build time). Native release builds need `API_URL` updated and a rebuild too.
5. `api.regpillar.com` is attached to the old project's API today. Moving it is the human's call: remove it there first,
   then add it to the new `api` service; until then use a new name.
6. Fill the final URLs into `CONNECT.md` §3.

## 5. Release routine (platform session)

1. `main` is green (CI or local checks: type-check every project that changed, API unit tests, `npm run smoke` against a local API).
2. Deploy `api` (and `face` if changed) from Railway → watch logs: migrations applied, seeds skipped/applied, "listening".
3. Run `npm run smoke -- --base <prod-url>`: health, login for each role, one GET per domain, sync cursor.
4. Write a line in `docs/notes/deploy-log.md` (time, commit, who asked, result).
5. If something breaks: redeploy the previous deployment in Railway (one click), then fix forward.

## 6. Freeze (H20)

No dependency upgrades, no schema changes except fixes, every fix deployed and the affected flow re-run. Before the
pitch: reset demo, pre-warm AI (open each demo page once), check `/api/ai/status`, record a full screen video of the
demo as a fallback.
