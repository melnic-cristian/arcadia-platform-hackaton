# Built with the repository root as context (the API imports packages/contracts by path).
FROM node:22-slim
WORKDIR /repo
COPY apps/api/package.json apps/api/package-lock.json apps/api/
RUN cd apps/api && npm ci
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN cd apps/api && npm run build && npm prune --omit=dev
WORKDIR /repo/apps/api
ENV NODE_ENV=production
CMD ["node", "dist/apps/api/src/main.js"]
