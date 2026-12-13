FROM node:22-bookworm-slim

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY . .

EXPOSE 5000
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && exec node server.js"]
