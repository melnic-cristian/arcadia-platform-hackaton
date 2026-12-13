# Platform notes: where the build differs from the spec

- **Repo layout**: specs moved from `arcadia-build-specs/` to `docs/spec/`, `CLAUDE.md` to the root, as every spec assumes.
- **Deploy from local**: `api` is deployed with `railway up` from the local checkout, built from `apps/api/Dockerfile`
  with the repo root as context. A Railway root directory of `apps/api` (DEPLOY §2) would leave `packages/contracts`
  out of the build. `.railway/railway.ts` is not used yet.
- **TypeScript 7 / Node 26** locally; the Docker image runs Node 22.
- **No `jose`, no `@nestjs/schedule`**: both are ESM-only and the API compiles to CommonJS. JWT HS256 is done with
  `node:crypto` (`src/core/jwt.ts`); the 06:00 job uses a small timer.
- **`bcryptjs`** instead of `bcrypt` (no native build).
- **Shared folders**: the API reaches `packages/contracts` through one file, `src/contracts.ts`; `tsconfig.json` maps
  `zod` to the API's own `node_modules` so the shared files type-check.
- **Seed provenance**: `is_seed` on users, artists, events, orders, tickets, follows. Demo reset deletes what is not
  seeded instead of what was "made today".
- **Demo accounts** exist as seed rows with fixed ids and placeholder e-mails; boot sets e-mail and password from env.
  The 48,200 fans are the demo fan plus 48,199 generated, so the tier counts are exact. Team fans
  (`TEAM_FAN_EMAILS`) are extra accounts that sign in with `FAN_DEMO_PASSWORD`.
- **Iași audience**: 2,784 from follows and purchases, topped up with 336 Mira Vale follows to exactly 3,120
  (Mira Vale shows 1,836 Fan app followers).
- **Add-ons**: 1,982 lines / 218,570 lei (spec: ≈ 1,830 / ≈ 204K) because orders average 1.91 tickets.
- **Event weekdays**: SEED §4 names four weekdays from the 2025–26 calendar. The dates are kept; weekdays are
  computed (20 Dec 2026 is a Sunday).
- **Sync cursor**: when a poll has no more events, the cursor jumps to the head so callers skip events they cannot see.
- **AI wait**: pages wait 6 s for the model, then show template text; the call still finishes (30 s limit) and is
  cached for the next request.
- **Invite e-mail** (API §4 said no e-mail goes out): with `RESEND_API_KEY` set, "Mark as signed" and both Resend
  buttons (Scout, Management) e-mail the invite link through Resend (`src/core/mail.ts`), after the transaction
  commits; a failed send never fails the request. Sender is `MAIL_FROM` (default `onboarding@resend.dev`, which only
  delivers to the Resend account's own address until a domain is verified). Without the key nothing changes: the link
  and QR code on the Scout "Signed" page still work.

## Jury access (13 Dec)

- `GET /auth/demo-credentials/:app` (management, scout, artist) returns that app's test account from the API's own
  variables; the internal apps' sign-in pages show it under the form ("Test account credentials", "Use test account").
  Only while `DEMO_CREDENTIALS=on` on `api`; off by default. Turn it off after judging: the boxes disappear, no release.
- `POST /auth/demo-social`: the Fan app's Google / Apple buttons sign into the demo fan. `DEMO_SOCIAL_LOGIN=off` turns it off.
- No password is in the repo or the app bundles; both come from the API at run time.
