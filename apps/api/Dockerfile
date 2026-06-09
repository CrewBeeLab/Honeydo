FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json tsconfig.json prisma.config.ts ./
COPY apps ./apps
COPY packages ./packages
COPY agent ./agent
RUN npm ci
RUN npm run prisma:generate
RUN npm run build:api
ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "--import", "tsx", "apps/api/src/main.ts"]
