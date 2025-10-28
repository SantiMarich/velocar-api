import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Admin E2E (inventory, discounts, availability)', () => {
  let app: INestApplication;
  let adminToken: string;
  let customerToken: string;

  const branchId = '00000000-0000-0000-0000-000000000001';

  let carModelId: string;
  let customerId: string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    // Login admin
    const a = await request(app.getHttpServer())
      .post('/admin/auth/login')
      .send({ email: 'admin@velocar.io', password: 'admin123' })
      .expect(201);
    adminToken = a.body.accessToken;

    // Login customer
    const c = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'customer@velocar.io', password: 'customer123' })
      .expect(201);
    customerToken = c.body.accessToken;

    // whoami para obtener el UUID del customer (sub)
    const who = await request(app.getHttpServer())
      .get('/auth/whoami')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    customerId = who.body.sub;

    // Tomamos un CarModel existente (del seed)
    const cars = await request(app.getHttpServer())
      .get('/cars')
      .expect(200);
    if (!Array.isArray(cars.body) || cars.body.length === 0) {
      throw new Error('No hay CarModels en el catálogo. Verificá el seed.');
    }
    carModelId = cars.body[0].id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('Admin: upsert inventory', async () => {
    const res = await request(app.getHttpServer())
      .post('/admin/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ branchId, carModelId, quantity: 7 })
      .expect(201);

    expect(res.body).toBeDefined();
    expect(res.body.quantity).toBe(7);
    expect(res.body.branchId).toBe(branchId);
    expect(res.body.carModelId).toBe(carModelId);
  });

  it('Admin: availability check', async () => {
    const start = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // +24h
    const end   = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(); // +48h

    const res = await request(app.getHttpServer())
      .get('/admin/inventory/availability')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ branchId, carModelId, startDate: start, endDate: end })
      .expect(200);

    expect(res.body).toMatchObject({
      branchId,
      carModelId,
      startDate: expect.any(String),
      endDate: expect.any(String),
    });
    expect(res.body.capacity).toBeGreaterThan(0);
    expect(res.body.available).toBeGreaterThanOrEqual(0);
  });

  it('Admin: create discount for customer', async () => {
    const start = new Date().toISOString();
    const end = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(); // +10 días

    const res = await request(app.getHttpServer())
      .post('/admin/discounts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerId,                     // obtenido vía /auth/whoami
        name: 'Test Discount FIXED 10000',
        type: 'FIXED',
        value: 10000,
        startsAt: start,
        endsAt: end,
        active: true,
      })
      .expect(201);

    expect(res.body).toBeDefined();
    expect(res.body.customerId).toBe(customerId);
    expect(res.body.type).toBe('FIXED');
    expect(Number(res.body.value)).toBe(10000);
  });
});
