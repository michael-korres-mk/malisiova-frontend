##### Stage 1
FROM node:20.13.1 as node

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

##### Stage 2
FROM nginx:alpine
VOLUME /var/cache/nginx
COPY --from=node /app/dist /usr/share/nginx/html
COPY ./docker/config/nginx.conf /etc/nginx/conf.d/default.conf