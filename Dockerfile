FROM node:22-bookworm-slim AS frontend

WORKDIR /site
COPY shop-client/package.json shop-client/package-lock.json ./
RUN npm ci
COPY shop-client/ ./
RUN npm run build

FROM node:22-bookworm-slim

WORKDIR /app
COPY shop-api/package.json shop-api/package-lock.json ./
RUN npm ci --include=dev
COPY shop-api/ ./
COPY --from=frontend /site/dist /app/frontend

ENV NODE_ENV=production HOST=0.0.0.0 PORT=10000 SHOP_FRONTEND_DIR=/app/frontend
EXPOSE 10000
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && exec node server.js"]
