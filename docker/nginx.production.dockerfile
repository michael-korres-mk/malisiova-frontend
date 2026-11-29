# Web app image (GHCR: malisiova-frontend): the built app served by nginx.
#   docker build -f docker/nginx.production.dockerfile --build-arg VITE_API_URL=... .
# The VITE_* values are public build-time settings (see .env.example); the CI workflow passes the production ones.

##### Stage 1: build
FROM node:24.15.0-alpine AS build
ARG VITE_APP_URL
ARG VITE_API_URL
ARG VITE_BASE_URL=/
ARG VITE_WEB_APP=1
ARG VITE_KEYCLOAK_URL
ARG VITE_KEYCLOAK_REALM=malisiova
ARG VITE_KEYCLOAK_CLIENT_ID=malisiova-web
ENV VITE_APP_URL=$VITE_APP_URL VITE_API_URL=$VITE_API_URL VITE_BASE_URL=$VITE_BASE_URL VITE_WEB_APP=$VITE_WEB_APP \
    VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

##### Stage 2: serve
FROM nginx:1.29.3-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY ./docker/config/nginx.conf /etc/nginx/conf.d/default.conf
