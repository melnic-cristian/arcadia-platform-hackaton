# Artist app notes

The Artist app is two separate projects, each with its own `package.json` and `node_modules`:

- `apps/artist/artist-web`: the website. React + react-dom + react-router, bundled with Vite. `npm run web` serves http://127.0.0.1:5176 (already in the API's CORS list). Phone width (under 768 px) shows the bottom tabs from the phone frames; wider windows show the 232 px sidebar, and a show opens in a side panel next to the calendar.
- `apps/artist/artist-app`: the phone app. React Native CLI + Metro, with `ios/` and `android/` (bundle id `ro.callantis.arcadia.artist`, deep links `arcadia-artist://invite/<code>`). `npm start` runs Metro, and `npm run ios` / `npm run android` run the app. Run `pod install` in `ios/` before the first iOS build. The session token is kept in the Keychain.
- `apps/artist/shared`: display rules (`copy.ts`) and the sync map (`sync-map.ts`), with no UI imports. Both projects import them as `@shared/*`. They import `@contracts/*` and `@client` by path, and `zod` resolves from each project's own `node_modules`.

This deviates from ARCHITECTURE.md, which plans one react-native-web codebase per app. The team asked for a plain React website and a separate Metro app, so the screens exist twice (DOM + CSS and React Native). The data, copy and sync logic live once in `shared/` and `packages/client`.

`packages/ui` was empty when this was built, so both projects keep their own tokens and components with the values in DESIGN.md (dark theme, Space Grotesk, Inter). Swap them for `@ui` when that package lands.

Both call the shared demo API at `https://api.callantis.ro/api`. On the website, `VITE_API_URL` overrides it. Sync follows FLOWS: calendar and home refresh on `event.created`, `event.updated` and `schedule.updated` (toast: "New show in your calendar."); news on `news.analysed`; footage and home on `footage.*`; profile and the first-day checklist on `artist.onboarding_step` and `artist.platform_connected`; everything on `demo.reset`.

Figma home says "Hi, Mira". The screen uses the API greeting (`Good morning, Mira`) and, on a first day, `Welcome, {name}`. Song titles and figures come from the API, not the placeholder names in the frames.

Deployed: Railway service `artist-web` (project Arcadia, production) at https://arcadia-artist.callantis.ro (Cloudflare CNAME to Railway, DNS only, like `api.callantis.ro`) and https://arcadia-artist.up.railway.app. It builds from the repo root with `apps/artist/artist-web/Dockerfile` (variable `RAILWAY_DOCKERFILE_PATH`; `VITE_API_URL` is set at build time) and serves the build with `vite preview` on `$PORT`. Redeploy: `railway up --service artist-web` from the repo root. The API variable `ARTIST_APP_URL` (used in invite links) is not set yet; that is the platform session's call.

Backend was not edited.
