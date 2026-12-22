FROM node:lts-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY services/interaction-service/package.json ./services/interaction-service/package.json

RUN npm ci --workspace=@portofa/shared --workspace=@portofa/interaction-service --include-workspace-root

COPY packages/shared ./packages/shared
RUN npm run build -w @portofa/shared

COPY services/interaction-service ./services/interaction-service
RUN npm run build -w @portofa/interaction-service

FROM node:lts-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4004

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY services/interaction-service/package.json ./services/interaction-service/package.json

RUN npm ci --omit=dev --ignore-scripts --workspace=@portofa/shared --workspace=@portofa/interaction-service --include-workspace-root \
    && npm cache clean --force

COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/services/interaction-service/dist ./services/interaction-service/dist

USER node
EXPOSE 4004
CMD ["node", "services/interaction-service/dist/index.js"]
