import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
const prisma = new PrismaClient();

async function main() {
  const adminPass = await bcrypt.hash('admin123', 10);
  const custPass  = await bcrypt.hash('customer123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@velocar.io' },
    update: {},
    create: { email: 'admin@velocar.io', fullName: 'Admin', role: 'employee', passwordHash: adminPass },
  });

  const customer = await prisma.user.upsert({
    where: { email: 'customer@velocar.io' },
    update: {},
    create: { email: 'customer@velocar.io', fullName: 'John Customer', role: 'customer', passwordHash: custPass },
  });

  const cba = await prisma.branch.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: { id: '00000000-0000-0000-0000-000000000001', name: 'Córdoba Centro', address: 'Av. Colón 1000' },
  });
  const nva = await prisma.branch.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: {},
    create: { id: '00000000-0000-0000-0000-000000000002', name: 'Nueva Córdoba', address: 'Bv. Chacabuco 600' },
  });

  const corolla = await prisma.carModel.create({ data: { brand: 'Toyota', model: 'Corolla', year: 2022, seats: 5, transmission: 'AUTO', fuel: 'GASOLINE', dailyRate: 45000 } });
  const golf    = await prisma.carModel.create({ data: { brand: 'Volkswagen', model: 'Golf', year: 2021, seats: 5, transmission: 'MANUAL', fuel: 'GASOLINE', dailyRate: 42000 } });
  const kwid    = await prisma.carModel.create({ data: { brand: 'Renault', model: 'Kwid', year: 2023, seats: 4, transmission: 'MANUAL', fuel: 'GASOLINE', dailyRate: 30000 } });
  const leaf    = await prisma.carModel.create({ data: { brand: 'Nissan', model: 'Leaf', year: 2020, seats: 5, transmission: 'AUTO', fuel: 'EV', dailyRate: 60000 } });

  await prisma.inventory.createMany({
    data: [
      { branchId: cba.id, carModelId: corolla.id, quantity: 3 },
      { branchId: cba.id, carModelId: golf.id,    quantity: 2 },
      { branchId: nva.id, carModelId: kwid.id,    quantity: 4 },
      { branchId: nva.id, carModelId: leaf.id,    quantity: 1 },
    ],
    skipDuplicates: true
  });

  // Descuento vigente hoy (10%)
  await prisma.discount.create({
    data: {
      customerId: customer.id,
      name: 'Bienvenida 10%',
      type: 'PERCENTAGE',
      value: 10,
      startsAt: new Date(Date.now() - 86400000),
      endsAt: new Date(Date.now() + 86400000 * 30),
      active: true,
    },
  });

  // Descuento futuro (15%) para probar cambio por fecha
  await prisma.discount.create({
    data: {
      customerId: customer.id,
      name: 'BF 15%',
      type: 'PERCENTAGE',
      value: 15,
      startsAt: new Date('2025-11-20T00:00:00Z'),
      endsAt:   new Date('2025-11-30T23:59:59Z'),
      active: true,
    },
  });

  console.log('Seed listo ✅');
}

main().finally(() => prisma.$disconnect());
