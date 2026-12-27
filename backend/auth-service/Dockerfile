FROM node:lts-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY backend/auth-service/package.json ./backend/auth-service/package.json

RUN npm ci --workspace=@portofa/shared --workspace=@portofa/auth-service --include-workspace-root

COPY packages/shared ./packages/shared
RUN npm run build -w @portofa/shared

COPY backend/auth-service ./backend/auth-service
RUN npm run build -w @portofa/auth-service

FROM node:lts-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4001

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY backend/auth-service/package.json ./backend/auth-service/package.json

RUN npm ci --omit=dev --ignore-scripts --workspace=@portofa/shared --workspace=@portofa/auth-service --include-workspace-root \
    && npm cache clean --force

COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/backend/auth-service/dist ./backend/auth-service/dist

USER node
EXPOSE 4001
CMD ["node", "backend/auth-service/dist/index.js"]
