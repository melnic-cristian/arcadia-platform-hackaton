# Scout front end: where the code differs from the spec

Written by the scout front-end session. The backend (`apps/api`), `packages/contracts` and `packages/client` were not
edited; every call goes through `@client` (`scout.*`, `platform.login/me`).

## Layout

Same pattern as Artist and Fan:

- `apps/scout/shared/` — `sync-map.ts` (event → query keys, the `scout.spike` toast, default API URL) and `copy.ts`
  (labels, option lists and pure text helpers). Imported by path as `@shared/*` from both projects.
- `apps/scout/scout-web/` — Vite + React DOM, port 5175 (`npm run dev`), Dockerfile like artist-web.
- `apps/scout/scout-app/` — bare React Native (iOS + Android), copied from artist-app and renamed
  (`ArcadiaScout`, `ro.callantis.arcadia.scout`, deep links `arcadia-scout://`). `npm start`, `npm run ios` (after
  `cd ios && pod install`), `npm run android`.

Screens in both: Login, Discover (filters, KPIs, ranked list), Profile (metrics with source, 90-day chart against the
median, releases, label check, why, contacts, stage menu), Watchlist with Disco on spikes, Compare (2–4 artists),
Pipeline (board on wide screens, stage chips on phones) with the card drawer, Mark as signed, Log outreach, Add artist,
Signed (invite status, resend, QR + link).

Deployed: Railway service `scout-web` (project Arcadia, production) at https://arcadia-scout.callantis.ro (Cloudflare
CNAME to Railway plus the `_railway-verify` TXT, DNS only, like `arcadia-artist`) and
https://scout-web-production-c3c8232f.up.railway.app. Like `artist-web`, it builds from the repo root with
`apps/scout/scout-web/Dockerfile` (variable `RAILWAY_DOCKERFILE_PATH`; `VITE_API_URL` set at build time) and serves the
build with `vite preview` on `$PORT`. Redeploy: `railway up --service scout-web --ci` from the repo root. The API
 already answers CORS for both origins.

## Deviations

- **Two codebases, not one.** The web app is React DOM, not react-native-web, following what artist-web/artist-app
  already do. Screens are mirrored, not shared.
- **Local tokens.** Both projects use a local copy of the DESIGN.md tokens instead of `packages/ui`, as the artist apps
  do.
- **Invite e-mail is typed in.** `POST …/sign` needs a real `inviteEmail`; the contacts we return are masked, so the
  sign form has an e-mail field.
- **Label manager** is a fixed list (`Andrei P.`) and the Signed hero says "visible to Andrei P.": the API returns
  neither a manager list nor the manager on `SignedRow`.
- **Disco mascot** is an approximate pixel SVG, not the Figma vector.
- **No link to Management** on the Signed page: the Management web URL is not settled yet.
- **Compare list** lives in sessionStorage (web) / memory (app), at most 4 ids; the URL `?ids=` wins on web.
- **Not checked logged in.** The screens were typechecked and built (web build, iOS bundle) but not viewed with a scout
  account.
