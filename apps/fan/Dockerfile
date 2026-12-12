# Fan web: the React Native screens built for the browser (Vite + react-native-web), served as a static SPA.
# Built with the repository root as context: the app imports packages/{contracts,client,ui} by path.
FROM node:22-slim AS build
WORKDIR /repo
COPY apps/fan/package.json apps/fan/package-lock.json apps/fan/
RUN cd apps/fan && npm ci --ignore-scripts --no-audit --no-fund
COPY packages/contracts packages/contracts
COPY packages/client packages/client
COPY packages/ui packages/ui
COPY apps/fan apps/fan
ARG VITE_API_URL=https://api-production-66b96e10.up.railway.app/api
ENV VITE_API_URL=$VITE_API_URL
RUN cd apps/fan && npm run build:web

FROM nginx:1.27-alpine
# nginx renders /etc/nginx/templates/*.template with the environment ($PORT from Railway) at start.
COPY apps/fan/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/fan/web/dist /usr/share/nginx/html
ENV PORT=8080
