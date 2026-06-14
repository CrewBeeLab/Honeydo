FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json tsconfig.json prisma.config.ts ./
COPY apps ./apps
COPY packages ./packages
COPY agent ./agent

RUN npm ci
RUN npm run prisma:generate
RUN npm run build:web && npm run build:repositories && npm run build:api && npm run build:worker

ENV NODE_ENV=production
ENV HONEYDO_APP_PORT=3000
ENV HONEYDO_WEB_DIST_DIR=/app/apps/web/dist

EXPOSE 3000

CMD ["sh", "-c", "npm run prisma:migrate:deploy && node --import tsx apps/api/src/main.ts"]
