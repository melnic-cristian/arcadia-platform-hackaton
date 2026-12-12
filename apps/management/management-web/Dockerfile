# Build context is the repo root: the site imports packages/contracts, packages/client and apps/management/shared by path.
FROM node:22-alpine
WORKDIR /repo
COPY packages/config ./packages/config
COPY packages/contracts ./packages/contracts
COPY packages/client ./packages/client
COPY packages/ui ./packages/ui
COPY apps/management/shared ./apps/management/shared
COPY apps/management/management-web/package.json apps/management/management-web/package-lock.json ./apps/management/management-web/
WORKDIR /repo/apps/management/management-web
RUN npm ci --no-audit --no-fund
COPY apps/management/management-web ./
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npx tsc --noEmit -p . && npx vite build
CMD ["sh", "-c", "npx vite preview --host 0.0.0.0 --port ${PORT:-8080} --strictPort"]
