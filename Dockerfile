FROM node:24-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
COPY localai/src/ ../localai/src/
RUN npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=10000
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src/ ./src/
COPY backend/scripts/ ./scripts/
COPY --from=frontend-build /app/frontend/dist/ /app/frontend/dist/
USER node
EXPOSE 10000
CMD ["node", "src/server.js"]
