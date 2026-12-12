# Fan website

The Fan app for the browser: the phone screens plus the desktop screens (`src/desktop/`, ≥ 1024 px), rendered with
react-native-web and bundled with Vite. The iOS and Android app is the separate project in `../fan-app`; formatting and
the sync map are shared from `../shared`.

- Production: https://web-fan-production.up.railway.app
- API: production by default; `VITE_API_URL` (or `.env`, see `.env.example`) points it elsewhere.

```bash
npm install
npm run web                      # http://localhost:5173
npm run build:web                # typecheck + dist/
```

## Deploy

From the repository root (the build needs `packages/` and `apps/fan/shared`):

```bash
railway up -s web-fan --ci
```

`web-fan` builds `apps/fan/fan-web/Dockerfile` (variable `RAILWAY_DOCKERFILE_PATH`) and serves `dist` with nginx, every
route falling back to `index.html`.
