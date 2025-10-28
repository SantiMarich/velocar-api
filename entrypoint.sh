#!/usr/bin/env sh
set -e

echo "📦 Esperando a la base de datos en $DATABASE_URL ..."

echo "🗄️  Ejecutando migraciones Prisma (deploy)..."
npx prisma migrate deploy

echo "🌱 Seed de datos..."
node dist/prisma/seed.js || echo "Seed falló (o ya poblado). Continuando..."

echo "🚀 Iniciando API..."
node dist/main.js
