FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV MONGOMS_DISABLE_POSTINSTALL=1
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --include=dev --no-audit --no-fund
COPY apps/api/src apps/api/src
COPY apps/api/tsconfig.json apps/api/
COPY packages/shared/src packages/shared/src
COPY packages/shared/tsconfig.json packages/shared/
RUN npm run build:api && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
WORKDIR /app
COPY --from=build /app/ ./
COPY scripts/ranked-listening*.json scripts/
COPY apps/web/public/assets/fonts/NotoSansJP-Regular.ttf apps/web/public/assets/fonts/
RUN chmod -R a+rX packages/shared scripts apps/web/public/assets/fonts \
    && chmod a+r package.json apps/api/package.json \
    && mkdir -p .local/uploads && chown node:node .local/uploads
USER node
WORKDIR /app/apps/api
RUN node -e "require('@learnjp/shared'); require('./dist/app')"
CMD ["node", "dist/main.js"]
