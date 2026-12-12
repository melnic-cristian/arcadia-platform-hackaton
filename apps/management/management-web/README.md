# Management web

The label manager's site (Figma "Label apps", page Management `1:2`): Overview (ticket sales + 5 analytics views),
Events with Disco, Campaigns (review, results, action templates), Fans & loyalty, News, Roster with new-signing
onboarding, Add event. Desktop and phone layouts from the same code (bottom tabs under 768 px).

React + react-router + TanStack Query + plain CSS (`src/styles.css`, tokens from DESIGN.md §2), like Artist web.
API calls only through `packages/client` (`managementApi`), shapes from `packages/contracts/src/management.ts`.

```bash
npm ci
VITE_API_URL=http://localhost:3001/api npm run dev   # http://127.0.0.1:5174
npm run build:web                                     # typecheck + dist/
```

- `VITE_API_URL` defaults to the production API. `VITE_SCOUT_URL` turns on the Talent pipeline link.
- Local only: `VITE_DEV_TOKEN` in `.env.local` (git-ignored) signs the dev server in, so a test run needs no password.
- Deploy: Railway service `web-management`, Dockerfile `apps/management/management-web/Dockerfile` (build context = repo
  root), build arg `VITE_API_URL`.
