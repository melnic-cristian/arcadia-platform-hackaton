# Build context is the repo root: the site imports packages/contracts, packages/client and apps/artist/shared by path.
FROM node:22-alpine
WORKDIR /repo
COPY packages/config ./packages/config
COPY packages/contracts ./packages/contracts
COPY packages/client ./packages/client
COPY packages/ui ./packages/ui
COPY apps/artist/shared ./apps/artist/shared
COPY apps/artist/artist-web/package.json apps/artist/artist-web/package-lock.json ./apps/artist/artist-web/
WORKDIR /repo/apps/artist/artist-web
RUN npm ci --no-audit --no-fund
COPY apps/artist/artist-web ./
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npx tsc --noEmit -p . && npx vite build
CMD ["sh", "-c", "npx vite preview --host 0.0.0.0 --port ${PORT:-8080} --strictPort"]
