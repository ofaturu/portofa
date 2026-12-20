FROM node:lts-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY services/showcase-service/package.json ./services/showcase-service/package.json

RUN npm ci --workspace=@portofa/shared --workspace=@portofa/showcase-service --include-workspace-root

COPY packages/shared ./packages/shared
RUN npm run build -w @portofa/shared

COPY services/showcase-service ./services/showcase-service
RUN npm run build -w @portofa/showcase-service

FROM node:lts-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4002

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY services/showcase-service/package.json ./services/showcase-service/package.json

RUN npm ci --omit=dev --ignore-scripts --workspace=@portofa/shared --workspace=@portofa/showcase-service --include-workspace-root \
    && npm cache clean --force

COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/services/showcase-service/dist ./services/showcase-service/dist

USER node
EXPOSE 4002
CMD ["node", "services/showcase-service/dist/index.js"]
