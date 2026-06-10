FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/

RUN npm install --workspace apps/api --workspace packages/shared --include-workspace-root

COPY packages/shared packages/shared
COPY apps/api apps/api

WORKDIR /app/apps/api

# Postgres schema is used inside docker compose
RUN npx prisma generate --schema prisma/schema.postgres.prisma

EXPOSE 4000

CMD npx prisma db push --schema prisma/schema.postgres.prisma --accept-data-loss && npx tsx src/seed.ts && npx tsx src/index.ts
