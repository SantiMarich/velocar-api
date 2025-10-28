# VeloCar – Agencia de Reserva de Autos (Backend)

Arquitectura propuesta y código base para cumplir el challenge. Tech stack:
- **NestJS + TypeScript**
- **Prisma ORM** sobre **PostgreSQL**
- **JWT** (roles: `customer`, `employee`)
- **Swagger (OpenAPI)**
- **Dockerfile + docker-compose**
- Validación con **class-validator**, manejo de errores global, seeds y migraciones con Prisma.

---

## 1) Dominio y Reglas de Negocio

### Entidades principales
- **User**: `id`, `email` (único), `passwordHash`, `fullName`, `role` (`customer` | `employee`), `createdAt`.
- **Branch** (Sucursal): `id`, `name`, `address`.
- **CarModel**: `id`, `brand`, `model`, `year`, `dailyRate` (decimal), `seats`, `transmission`, `fuel`.
- **Inventory**: `id`, `branchId`, `carModelId`, `quantity` (int). Clave única `(branchId, carModelId)`.
- **Reservation**: `id`, `customerId`, `branchId`, `carModelId`, `startDate`, `endDate`, `status` (`PENDING` | `CONFIRMED` | `CANCELED`), `dailyRateAtBooking`, `days`, `subtotal`, `discountId?`, `discountAmount` (decimal), `total` (decimal), `createdAt`.
- **Discount**: `id`, `customerId`, `name`, `type` (`PERCENTAGE` | `FIXED`), `value` (decimal), `startsAt`, `endsAt`, `active` (bool).

### Disponibilidad (regla clave)
Para un par `(branchId, carModelId)` y un rango `[startDate, endDate)`, la cantidad de reservas **activas** (no canceladas) que se solapan con ese rango no debe superar `Inventory.quantity`.

**Criterio de solapamiento**: A y B se solapan si `A.start < B.end` **y** `A.end > B.start`.

### Descuentos (mejor aplicable)
Al crear una reserva, filtrar descuentos del cliente `active = true` y `now()` dentro de `[startsAt, endsAt]`. Calcular beneficio para cada uno y aplicar el **máximo**. Si `type = PERCENTAGE`, `discountAmount = subtotal * value/100`; si `FIXED`, `discountAmount = min(value, subtotal)`. `total = subtotal - discountAmount`.

### Cancelación (política propuesta)
- Se puede cancelar **sin cargo** hasta **48 h** antes de `startDate`.
- Entre 48 h y 24 h: cargo del **25%** del `subtotal`.
- Menos de 24 h: cargo del **50%** del `subtotal`.
- Después de `startDate`: no cancelable desde público; solo empleado puede marcar `CANCELED` con nota administrativa.

> La cancelación actualiza `status = CANCELED` y registra `cancellationFee` (opcional si se desea), sin liberar "cupos históricos"; la disponibilidad se calcula siempre en tiempo real por solapamientos **excluyendo** canceladas.

---

## 2) Modelo de Datos (ERD ASCII)

```
User (id PK) --< Reservation (customerId FK) >-- Discount (customerId FK)
   |role: customer/employee

Branch (id PK) --< Inventory (branchId, carModelId unique) >-- CarModel (id PK)

Reservation: (branchId FK) (carModelId FK)
```

Campos clave e índices sugeridos:
- Índice compuesto en `Reservation(branchId, carModelId, startDate, endDate, status)`.
- Único en `User.email`.
- Único en `Inventory(branchId, carModelId)`.

---

## 3) Endpoints

### Público (Cliente)
- `POST /auth/register` – Registro cliente.
- `POST /auth/login` – Login cliente.
- `GET /cars` – Lista con filtros: `brand`, `seats`, `transmission`, `fuel`, `branchId`, `startDate`, `endDate` (si se provee rango, solo devuelve modelos con disponibilidad > 0).
- `GET /cars/:id` – Detalle.
- `POST /reservations` – Crea reserva para el **cliente autenticado**. Body: `{ carModelId, branchId, startDate, endDate }`. Aplica descuento óptimo automáticamente. Devuelve `Reservation` con `total`.
- `GET /reservations/me` – Listado de mis reservas con filtros básicos por `status`, `dateFrom`, `dateTo`.
- `DELETE /reservations/:id` – Cancela si cumple política. Devuelve datos + `cancellationFee`.

### Backoffice (Empleado)
- `POST /admin/auth/login` – Login empleado.
- `POST /admin/cars` – Crear `CarModel`.
- `PUT /admin/cars/:id` – Actualizar.
- `POST /admin/inventory` – Crear/actualizar stock (`branchId`, `carModelId`, `quantity`).
- `GET /admin/availability` – Query de disponibilidad por sucursal/modelo/rango.
- `POST /admin/discounts` – Crear descuento para un cliente.
- `GET /admin/reservations` – Listado global (filtros por `branchId`, `status`, rango de fechas, `customerId`).

**Seguridad**
- Rutas `/admin/**`: requieren `role = employee`.
- Rutas públicas sensibles: requieren `role = customer` para *mis reservas*.

---

## 4) Cálculo de Disponibilidad (SQL/Prisma)

Pseudocódigo Prisma:
```ts
const overlapping = await prisma.reservation.count({
  where: {
    branchId, carModelId,
    status: { in: ['PENDING','CONFIRMED'] },
    startDate: { lt: endDate },
    endDate: { gt: startDate },
  },
});
const { quantity } = await prisma.inventory.findUnique({
  where: { branchId_carModelId: { branchId, carModelId } },
});
if (overlapping >= quantity) throw new ConflictException('No availability');
```

---

## 5) Validación y Manejo de Errores

- DTOs con `class-validator` (`@IsDateString()`, `@IsUUID()`, etc.).
- `ValidationPipe({ whitelist: true, transform: true })` global.
- Filtro de excepciones (HTTPExceptionFilter) para payload consistente: `{ error: { code, message, details? } }`.

---

## 6) Seguridad (JWT + Guards)

- `POST /auth/login` y `/admin/auth/login` devuelven `{ accessToken }`.
- `JwtAuthGuard` valida token.
- `RolesGuard` verifica `@Roles('customer')` o `@Roles('employee')`.
- Hash de contraseña con `bcrypt` (`saltRounds=10`).

Decorador y guard:
```ts
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
```

---

## 7) OpenAPI/Swagger

En `main.ts`:
```ts
const config = new DocumentBuilder()
  .setTitle('VeloCar API')
  .setDescription('Agencia de reservas de autos')
  .setVersion('1.0')
  .addBearerAuth()
  .build();
const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('docs', app, document);
```

---

## 8) Prisma Schema (schema.prisma)

```prisma
// datasource & generator
.datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
.generator client { provider = "prisma-client-js" }

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  fullName     String
  role         Role
  createdAt    DateTime @default(now())
  reservations Reservation[]
  discounts     Discount[]
}

enum Role { customer employee }

model Branch {
  id        String      @id @default(uuid())
  name      String
  address   String
  inventory Inventory[]
  reservations Reservation[]
}

model CarModel {
  id        String      @id @default(uuid())
  brand     String
  model     String
  year      Int
  seats     Int?
  transmission String? // AUTO | MANUAL
  fuel      String?    // GASOLINE | DIESEL | HYBRID | EV
  dailyRate Decimal
  inventory Inventory[]
  reservations Reservation[]
}

model Inventory {
  id         String   @id @default(uuid())
  branch     Branch   @relation(fields: [branchId], references: [id])
  branchId   String
  carModel   CarModel @relation(fields: [carModelId], references: [id])
  carModelId String
  quantity   Int

  @@unique([branchId, carModelId])
}

model Reservation {
  id         String   @id @default(uuid())
  customer   User     @relation(fields: [customerId], references: [id])
  customerId String
  branch     Branch   @relation(fields: [branchId], references: [id])
  branchId   String
  carModel   CarModel @relation(fields: [carModelId], references: [id])
  carModelId String
  startDate  DateTime
  endDate    DateTime
  status     ReservationStatus @default(PENDING)
  dailyRateAtBooking Decimal
  days       Int
  subtotal   Decimal
  discount   Discount? @relation(fields: [discountId], references: [id])
  discountId String?
  discountAmount Decimal @default(0)
  total      Decimal
  createdAt  DateTime @default(now())

  @@index([branchId, carModelId, startDate, endDate, status])
}

enum ReservationStatus { PENDING CONFIRMED CANCELED }

model Discount {
  id         String   @id @default(uuid())
  customer   User     @relation(fields: [customerId], references: [id])
  customerId String
  name       String
  type       DiscountType
  value      Decimal
  startsAt   DateTime
  endsAt     DateTime
  active     Boolean  @default(true)
  reservations Reservation[]
}

enum DiscountType { PERCENTAGE FIXED }
```

---

## 9) Servicios clave (pseudocódigo Nest)

**ReservationsService.create()**
```ts
async create(dto: CreateReservationDto, userId: string) {
  const { branchId, carModelId, startDate, endDate } = dto;
  // 1) validar fechas
  if (new Date(startDate) >= new Date(endDate)) throw new BadRequestException('Invalid range');

  // 2) disponibilidad
  await this.assertAvailability(branchId, carModelId, startDate, endDate);

  // 3) precios
  const model = await this.prisma.carModel.findUnique({ where: { id: carModelId } });
  const days = Math.ceil((+new Date(endDate) - +new Date(startDate)) / (1000*60*60*24));
  const subtotal = new Prisma.Decimal(model.dailyRate).mul(days);

  // 4) mejor descuento
  const discount = await this.pickBestDiscount(userId, subtotal);
  const discountAmount = discount ? this.calcDiscount(subtotal, discount) : new Prisma.Decimal(0);
  const total = subtotal.sub(discountAmount);

  // 5) crear
  return this.prisma.reservation.create({ data: {
    customerId: userId, branchId, carModelId, startDate, endDate,
    dailyRateAtBooking: model.dailyRate, days, subtotal,
    discountId: discount?.id ?? null, discountAmount, total,
    status: 'CONFIRMED',
  }});
}
```

**ReservationsService.cancel()**
```ts
async cancel(id: string, user: JwtUser, byEmployee = false) {
  const r = await this.prisma.reservation.findUnique({ where: { id } });
  if (!r) throw new NotFoundException();
  if (!byEmployee && user.role !== 'employee' && r.customerId !== user.sub)
    throw new ForbiddenException();

  const now = new Date();
  let fee = new Prisma.Decimal(0);
  if (!byEmployee) {
    const hoursToStart = ( +r.startDate - +now ) / 36e5;
    if (hoursToStart < 0) throw new BadRequestException('Already started');
    else if (hoursToStart < 24) fee = r.subtotal.mul(0.5);
    else if (hoursToStart < 48) fee = r.subtotal.mul(0.25);
  }
  return this.prisma.reservation.update({ where: { id }, data: { status: 'CANCELED' } });
}
```

---

## 10) Estructura del Proyecto

```
velocar-api/
  src/
    main.ts
    app.module.ts
    common/
      exceptions/http-exception.filter.ts
      decorators/roles.decorator.ts
      guards/jwt-auth.guard.ts
      guards/roles.guard.ts
    auth/
      auth.module.ts
      auth.controller.ts
      auth.service.ts
      jwt.strategy.ts
      dto/
    users/
      users.module.ts
      users.service.ts
      users.controller.ts (solo admin si se necesita)
    cars/
      cars.module.ts
      cars.service.ts
      cars.controller.ts
    inventory/
      inventory.module.ts
      inventory.service.ts
      inventory.controller.ts (admin)
    reservations/
      reservations.module.ts
      reservations.service.ts
      reservations.controller.ts
    discounts/
      discounts.module.ts
      discounts.service.ts
      discounts.controller.ts (admin)
    prisma/
      prisma.module.ts
      prisma.service.ts
  prisma/
    schema.prisma
    seed.ts
  Dockerfile
  docker-compose.yml
  .env.example
  README.md
  package.json
  tsconfig.json
```

---

## 11) Docker y Ambiente

**docker-compose.yml** (resumen):
```yaml
version: '3.9'
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: velocar
    ports:
      - '5432:5432'
    volumes:
      - dbdata:/var/lib/postgresql/data
  api:
    build: .
    env_file: .env
    depends_on:
      - db
    ports:
      - '3000:3000'
    command: sh -c "npx prisma migrate deploy && node dist/main.js"
volumes:
  dbdata:
```

**.env.example**
```
DATABASE_URL="postgresql://postgres:postgres@db:5432/velocar?schema=public"
JWT_SECRET="supersecret"
PORT=3000
NODE_ENV=development
```

**Dockerfile** (Node 20):
```dockerfile
FROM node:20-alpine as builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY prisma ./prisma
ENV NODE_ENV=production
CMD ["node","dist/main.js"]
```

---

## 12) Seeds (prisma/seed.ts)

- Crea un usuario `employee` (admin demo), un `customer` demo.
- Crea 2 sucursales (Córdoba Centro, Nueva Córdoba), 4 modelos de auto y su inventario.
- Crea 1 descuento del 10% para el `customer`.

Pseudocódigo:
```ts
await prisma.user.upsert({ where:{email:'admin@velocar.io'}, update:{}, create:{
  email:'admin@velocar.io', fullName:'Admin', role:'employee', passwordHash: hash('admin123')
}});
```

---

## 13) DTOs ejemplo

```ts
export class CreateReservationDto {
  @IsUUID() branchId: string;
  @IsUUID() carModelId: string;
  @IsDateString() startDate: string;
  @IsDateString() endDate: string;
}

export class RegisterDto {
  @IsEmail() email: string;
  @IsString() @MinLength(6) password: string;
  @IsString() fullName: string;
}
```

---

## 14) Tests (idea)
- **Unit**: descuento óptimo, cálculo de días, overlap.
- **e2e** (Supertest): registro/login, crear reserva con disponibilidad, cancelar con política.

---

## 15) README (extracto)
- `npm i`
- `cp .env.example .env`
- `docker compose up -d db`
- `npx prisma generate && npx prisma migrate dev --name init && ts-node prisma/seed.ts`
- `npm run start:dev`
- Swagger: `http://localhost:3000/docs`

---
