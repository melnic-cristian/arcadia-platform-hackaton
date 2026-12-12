# Fan app

One React Native codebase for iOS, Android and the web (react-native-web, bundled with Vite).
Screens follow the Fan Figma file; frames are saved in `docs/design/fan/`, differences in `docs/notes/fan-app.md`.

- Web (production): https://web-fan-production.up.railway.app
- API: production by default. For a local API copy `.env.example` to `.env` (native) or set `VITE_API_URL` (web).

## Run

```bash
npm install
npm run web                      # http://localhost:5173  (VITE_API_URL=http://localhost:3001/api npm run web for a local API)
npm start                        # Metro, for the native apps
npm run ios                      # needs Xcode, CocoaPods (cd ios && pod install) and an iOS simulator runtime
npm run android                  # needs JDK 17 and the Android SDK (ANDROID_HOME, a running emulator or a phone)
```

Native identifiers: bundle id / application id `ro.arcadiasound.fan`, display name "Arcadia", deep links
`arcadia-fan://` with the same paths as the web URLs (`/events/:id`, `/tickets/:id`, `/offers/:id`, …).

## Build for testers

```bash
cd android && ./gradlew assembleRelease   # app/build/outputs/apk/release/app-release.apk (debug keystore, fine for the demo)
```

iOS on your iPhone (cable, Developer Mode on, Xcode signed in to your Apple account under Settings → Accounts):

```bash
npm run ios:device               # Release build, JS bundled, production API; installs and opens the app
```

`TEAM_ID=<team>` picks the signing team, `DEVICE=<udid>` the phone, `CONFIG=Debug` a Metro build. With a free
(Personal Team) account the app runs for 7 days, then run the command again; the first time, trust the account on the
phone in Settings → General → VPN & Device Management. In Xcode use `ios/ArcadiaFan.xcworkspace`, never the
`.xcodeproj`.

## Deploy the web build

From the repository root (the build needs `packages/`):

```bash
railway up -s web-fan --ci
```

`web-fan` builds `apps/fan/Dockerfile` (variable `RAILWAY_DOCKERFILE_PATH`) and serves `web/dist` with nginx, every
route falling back to `index.html`.

## Notes

- Fonts live in `packages/ui/fonts`; `npm run fonts` links them into iOS and Android after a change.
- Icons are the Figma SVG exports in `src/assets/icons`; `node scripts/gen-icons.mjs` rebuilds `src/assets/icons.ts`.
- Sync: `/api/sync` every 3 s while signed in; the inbox badge drives refreshes (see `src/lib/sync-map.ts`).
- The demo payment always succeeds after 1.5 s. No card data is ever asked.
