FROM node:lts-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY backend/media-service/package.json ./backend/media-service/package.json

RUN npm ci --workspace=@portofa/shared --workspace=@portofa/media-service --include-workspace-root

COPY packages/shared ./packages/shared
RUN npm run build -w @portofa/shared

COPY backend/media-service ./backend/media-service
RUN npm run build -w @portofa/media-service

FROM node:lts-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4003
ENV UPLOAD_DIR=/data/uploads

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY backend/media-service/package.json ./backend/media-service/package.json

RUN npm ci --omit=dev --workspace=@portofa/shared --workspace=@portofa/media-service --include-workspace-root \
    && npm cache clean --force \
    && mkdir -p /data/uploads \
    && chown -R node:node /data/uploads

COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/backend/media-service/dist ./backend/media-service/dist

USER node
EXPOSE 4003
CMD ["node", "backend/media-service/dist/index.js"]
