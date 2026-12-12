# Build context is the repo root: the site imports packages/contracts, packages/client and apps/scout/shared by path.
FROM node:22-alpine
WORKDIR /repo
COPY packages/config ./packages/config
COPY packages/contracts ./packages/contracts
COPY packages/client ./packages/client
COPY apps/scout/shared ./apps/scout/shared
COPY apps/scout/scout-web/package.json apps/scout/scout-web/package-lock.json ./apps/scout/scout-web/
WORKDIR /repo/apps/scout/scout-web
RUN npm ci --no-audit --no-fund
COPY apps/scout/scout-web ./
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npx tsc --noEmit -p . && npx vite build
CMD ["sh", "-c", "npx vite preview --host 0.0.0.0 --port ${PORT:-8080} --strictPort"]
