# Management app (iOS + Android)

The label manager's app on the phone: the same screens as Management web in the phone layout (Figma page Management
`1:2`, phone frames 15:2938 …): Overview (ticket sales + 5 analytics views), Events + Disco, Campaigns (review, live
results, action templates), Fans & loyalty, News, Roster with onboarding, Add event.

Bare React Native 0.89 like the Artist app. Bundle id / applicationId `ro.callantis.arcadia.management`, display name
"Arcadia Management", deep links `arcadia-management://`. Talks to the production API (`src/config.ts`). The session
token is kept in the Keychain / Keystore. Fonts come from `packages/ui/fonts` (`npm run fonts` links them).

```bash
npm ci
cd ios && LANG=en_US.UTF-8 pod install && cd ..
npm start                      # Metro, for Debug builds
npm run ios:device             # Release build installed on the iPhone connected by cable (TEAM_ID=<team> optional)
cd android && ./gradlew assembleRelease   # app/build/outputs/apk/release/app-release.apk
```

Shared code: `packages/contracts`, `packages/client` (API calls, formatters, sync loop) and
`apps/management/shared/sync-map.ts`, imported by path (babel module-resolver + Metro watchFolders).
