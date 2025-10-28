# ---- Base deps (instala dependencias con lockfile) ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

# ---- Build (transpile TS a JS) ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Importante: prisma schema y generation para cliente
RUN npx prisma generate
# Compila src + prisma/seed.ts (ver ajuste tsconfig abajo)
RUN npm run build

# ---- Runtime (ligero, sólo prod deps + dist) ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Copiamos artefactos necesarios
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package*.json ./
# Entrypoint que hace migrate deploy + seed + arranca API
COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh
EXPOSE 3000
CMD ["/app/entrypoint.sh"]
