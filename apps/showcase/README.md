# Arcadia Sound — jury portal

Standalone landing page for Hackstage 2026. The four destinations are ordinary links in `index.html` so the portal works without JavaScript. The only script draws the decorative bass wave and handles the motion toggle.

From `apps/showcase`, using Node 22:

```sh
npm ci
npm run dev
```

Run `npm run build` to generate `dist/` and `npm run preview` to check the production build. The build reuses Arcadia's fonts from `packages/ui`; the output is self-contained and needs no API or app environment variables.

Production is [showcase.callantis.ro](https://showcase.callantis.ro), served by the `arcadia-showcase` Cloudflare Worker as static assets. To publish an update from `apps/showcase`, use Node 22.19+ and an authenticated Cloudflare account with access to `callantis.ro`:

```sh
npm run build
npx wrangler@4.173.1 deploy
```
