# Build context is the repo root: the site imports packages/contracts, packages/client and apps/artist/shared by path.
FROM node:22-alpine
WORKDIR /repo
COPY packages/config ./packages/config
COPY packages/contracts ./packages/contracts
COPY packages/client ./packages/client
COPY apps/artist/shared ./apps/artist/shared
COPY apps/artist/web-artist/package.json apps/artist/web-artist/package-lock.json ./apps/artist/web-artist/
WORKDIR /repo/apps/artist/web-artist
RUN npm ci --no-audit --no-fund
COPY apps/artist/web-artist ./
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npx tsc --noEmit -p . && npx vite build
CMD ["sh", "-c", "npx vite preview --host 0.0.0.0 --port ${PORT:-8080} --strictPort"]
