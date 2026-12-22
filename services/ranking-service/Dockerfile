FROM node:lts-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY services/ranking-service/package.json ./services/ranking-service/package.json

RUN npm ci --workspace=@portofa/shared --workspace=@portofa/ranking-service --include-workspace-root

COPY packages/shared ./packages/shared
RUN npm run build -w @portofa/shared

COPY services/ranking-service ./services/ranking-service
RUN npm run build -w @portofa/ranking-service

FROM node:lts-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4005

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY services/ranking-service/package.json ./services/ranking-service/package.json

RUN npm ci --omit=dev --ignore-scripts --workspace=@portofa/shared --workspace=@portofa/ranking-service --include-workspace-root \
    && npm cache clean --force

COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/services/ranking-service/dist ./services/ranking-service/dist

USER node
EXPOSE 4005
CMD ["node", "services/ranking-service/dist/index.js"]
