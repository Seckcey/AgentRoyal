FROM node:24.22.1-alpine AS build
WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit --ignore-scripts
COPY shared shared
COPY server server
COPY test test
COPY client client
COPY public public
COPY index.html ./
RUN npm test && npm run build

FROM node:24.22.1-alpine
WORKDIR /game
ARG REVISION=local
LABEL org.opencontainers.image.revision=$REVISION
ENV NODE_ENV=production PORT=3000 DB_PATH=/data/earth-v1.sqlite REVISION=$REVISION
RUN mkdir -p /data && chown node:node /data
COPY --from=build /game/dist dist
COPY --from=build /game/package.json package.json
COPY --from=build /game/shared shared
COPY --from=build /game/server server
USER node
EXPOSE 3000
HEALTHCHECK --interval=25s --timeout=4s --start-period=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1))"]
CMD ["node","--disable-warning=ExperimentalWarning","server/main.js"]
