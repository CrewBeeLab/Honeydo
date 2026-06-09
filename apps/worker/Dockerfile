FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json tsconfig.json prisma.config.ts ./
COPY apps ./apps
COPY packages ./packages
RUN npm ci
RUN npm run prisma:generate
RUN npm run build:worker
ENV NODE_ENV=production
CMD ["node", "--import", "tsx", "apps/worker/src/main.ts"]
