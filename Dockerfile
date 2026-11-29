FROM node:22-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
COPY prisma ./prisma
RUN npm install --no-audit --no-fund
RUN npx prisma generate

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV DATABASE_URL=file:/tmp/alerta-mundo.db
EXPOSE 3000

CMD ["sh", "-c", "npx prisma db push --skip-generate && npx tsx scripts/setup.ts && npx next start -H 0.0.0.0 -p ${PORT:-3000}"]
