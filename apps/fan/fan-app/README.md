# Fan app

React Native app for iOS and Android. The website is a separate project in `../fan-web`; formatting and the sync map are shared from `../shared`.
Screens follow the Fan Figma file; frames are saved in `docs/design/fan/`, differences in `docs/notes/fan-app.md`.

- API: production by default. For a local API copy `.env.example` to `.env`.

## Run

```bash
npm install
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

## Notes

- Fonts live in `packages/ui/fonts`; `npm run fonts` links them into iOS and Android after a change.
- Icons are the Figma SVG exports in `src/assets/icons`; `node scripts/gen-icons.mjs` rebuilds `src/assets/icons.ts` (copy it to `../fan-web/src/assets/` too).
- Sync: `/api/sync` every 3 s while signed in; the inbox badge drives refreshes (see `../shared/sync-map.ts`).
- The demo payment always succeeds after 1.5 s. No card data is ever asked.
