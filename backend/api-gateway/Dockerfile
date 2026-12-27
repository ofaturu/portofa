# Multi-stage Dockerfile for @portofa/api-gateway (Express + TypeScript)
FROM node:lts-slim AS builder

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY backend/api-gateway/package.json ./backend/api-gateway/package.json

RUN npm ci --workspace=@portofa/shared --workspace=@portofa/api-gateway --include-workspace-root

COPY packages/shared ./packages/shared
RUN npm run build -w @portofa/shared

COPY backend/api-gateway ./backend/api-gateway
RUN npm run build -w @portofa/api-gateway

FROM node:lts-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY backend/api-gateway/package.json ./backend/api-gateway/package.json

RUN npm ci --omit=dev --ignore-scripts --workspace=@portofa/shared --workspace=@portofa/api-gateway --include-workspace-root \
    && npm cache clean --force

COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/backend/api-gateway/dist ./backend/api-gateway/dist

USER node
EXPOSE 4000

CMD ["node", "backend/api-gateway/dist/index.js"]
