# Fan website (Vite + react-native-web), served as a static SPA.
# Built with the repository root as context: the site imports packages/{contracts,client,ui} and apps/fan/shared by path.
FROM node:22-slim AS build
WORKDIR /repo
COPY apps/fan/fan-web/package.json apps/fan/fan-web/package-lock.json apps/fan/fan-web/
RUN cd apps/fan/fan-web && npm ci --ignore-scripts --no-audit --no-fund
COPY packages/contracts packages/contracts
COPY packages/client packages/client
COPY packages/ui packages/ui
COPY apps/fan/shared apps/fan/shared
COPY apps/fan/fan-web apps/fan/fan-web
ARG VITE_API_URL=https://api-production-66b96e10.up.railway.app/api
ENV VITE_API_URL=$VITE_API_URL
RUN cd apps/fan/fan-web && npm run build

FROM nginx:1.27-alpine
# nginx renders /etc/nginx/templates/*.template with the environment ($PORT from Railway) at start.
COPY apps/fan/fan-web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/fan/fan-web/dist /usr/share/nginx/html
ENV PORT=8080
