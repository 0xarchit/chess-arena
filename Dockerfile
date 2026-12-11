FROM node:24-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
COPY localai/src/ ../localai/src/
RUN npm run build

FROM node:24-bookworm-slim AS backend-dependencies
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev \
    && find node_modules/stockfish/bin -maxdepth 1 -type f \
        ! -name 'stockfish-*-lite-single.js' ! -name 'stockfish-*-lite-single.wasm' -delete \
    && rm -rf node_modules/.bin/stockfish node_modules/stockfish/index.js \
        node_modules/stockfish/README.md node_modules/stockfish/scripts

FROM backend-dependencies AS runtime-files
COPY --from=frontend-build /app/frontend/dist/ /app/frontend/dist/
RUN set -eu; \
    version=$(node --print "require('stockfish/package.json').version"); \
    build=$(node --print "require('stockfish/package.json').buildVersion"); \
    for extension in js wasm; do \
        engine="/app/backend/node_modules/stockfish/bin/stockfish-${build}-lite-single.${extension}"; \
        asset="/app/frontend/dist/stockfish/${version}/stockfish.${extension}"; \
        cmp "$engine" "$asset"; \
        ln -sf "$engine" "$asset"; \
    done

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=10000
WORKDIR /app/backend
COPY --from=runtime-files /app/ /app/
COPY backend/src/ ./src/
COPY backend/scripts/ ./scripts/
USER node
EXPOSE 10000
CMD ["node", "--experimental-loader=@opentelemetry/instrumentation/hook.mjs", "--import", "./src/tracing.js", "src/server.js"]
