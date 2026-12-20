# Multi-stage Dockerfile for @portofa/web (Nuxt SSR)
FROM node:lts-slim AS builder

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN npm ci --workspace=@portofa/shared --workspace=@portofa/web --include-workspace-root

COPY packages/shared ./packages/shared
RUN npm run build -w @portofa/shared

COPY apps/web ./apps/web
RUN npm run build -w @portofa/web

FROM node:lts-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV NITRO_HOST=0.0.0.0
ENV NITRO_PORT=3000

COPY --from=builder --chown=node:node /app/apps/web/.output ./.output

USER node
EXPOSE 3000

CMD ["node", ".output/server/index.mjs"]
