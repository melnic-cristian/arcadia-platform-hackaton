# Deploy log

| When (Bucharest) | Commit | What | Result |
|---|---|---|---|
| 12 Dec 2026 11:00 | 6eada01 + Dockerfile | First deploy. Created Postgres and `api` in project Arcadia; `railway up -s api` from the local checkout | Seed 29 s; smoke passed (health, 4 logins, sync, 403/401 checks) |
| 12 Dec 2026 11:30 | 3c41684 | Management module: migrations 010-014, seeds `management@1`, `management-analytics@2`, `management-news@2` | Seeds 8.4 s; smoke passed incl. 7 Management GETs |
| 12 Dec 2026 11:36 | c0e5758 | Fan module: migration 030, no new seed | Smoke passed incl. /fan/home, /fan/events, /fan/inbox, /fan/tickets |
| 12 Dec 2026 12:00 | 84787ba | Scout module: migrations 040 and 050, seed `scout@1` | Seed 0.3 s; smoke passed incl. 4 Scout GETs |
| 12 Dec 2026 12:10 | 0c8c2cf | Artist module: migration 051, seed `artist@1` | Smoke passed incl. /artist/me, /artist/home, /artist/calendar |
| 12 Dec 2026 12:30 | f0482bd | Footage module: migration 060, seed `footage@1`. Created bucket `arcadia-media` and private service `face` (`railway up services/face --path-as-root -s face --ci`); bucket, face URL and shared key set as variables on `api` and `face` | Smoke passed incl. /artist/footage, /fan/footage. `FACE_THRESHOLD` not set: scanning is off |
| 12 Dec 2026 12:50 | cf32326 + face fix | `api`: media delete route. `face`: storage client option removed (boto3 1.35 rejected it) | `scripts/smoke/flows.mjs` on production: all passed (Flows 1, 2, 3, 5 plumbing, 6, 7), demo reset after |
| 12 Dec 2026 13:45 | 93f599e | API: orders with several ticket types, `Loyalty.nextPerks`, footage `newCount` + `POST /fan/footage/seen` (migration 061) | Deploy complete; flows passed locally |
| 12 Dec 2026 13:46 | (uncommitted Dockerfile) | New service `web-fan`: Fan web (Vite build served by nginx), domain `web-fan-production.up.railway.app` | `/`, deep routes and fonts answer 200; bundle points at the production API |
| 12 Dec 2026 20:05 | f0d516c | `web-fan`, `management-web`, `artist-web`: sign-in background, slideshow, artist and event photos (Dockerfiles copy `packages/ui`) | Deploy complete; photos in the bundles answer 200 |
| 12 Dec 2026 21:05 | 6ac2c7f | `face`: the face session's scanner (SFace → AuraFace cascade); variables `FACE_MODEL=sface+auraface`, `FACE_THRESHOLD=0.382`, `FACE_PREFILTER=0.25`. `api`: footage fixes, Resend removed. `management-web`: Footage tab | Deploy complete; `GET /fan/footage` says available; Footage tab in the bundle |
| 12 Dec 2026 21:20 | eec163c | `api`: `S3_ADDRESSING=path` (the bucket answers CORS only on path-style addresses; browser uploads from the Footage tab need it) | Deploy complete |

## How to deploy the API

From the repo root, on a laptop where `railway login` and `railway link` (project Arcadia, production) are done:

    railway up -s api --ci
    railway run -s api node scripts/smoke/smoke.mjs --base https://api-production-66b96e10.up.railway.app
    railway run -s api node scripts/smoke/flows.mjs --base https://api-production-66b96e10.up.railway.app --jpeg <photo without a face>
    railway up services/face --path-as-root -s face --ci

`railway up` uploads the local checkout (not GitHub). The service builds `apps/api/Dockerfile` with the repo root as
context (variable `RAILWAY_DOCKERFILE_PATH`), because the API imports `packages/contracts` by path.
