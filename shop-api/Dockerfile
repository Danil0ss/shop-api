FROM node:22-bookworm-slim

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY . .
COPY config/docker.json config/config.json

EXPOSE 5000
CMD ["sh", "-c", "./node_modules/.bin/sequelize-cli db:migrate && exec node server.js"]