import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReservationsService {
  constructor(private prisma: PrismaService) {}

  // 1) Verificación de disponibilidad por rango y sucursal/modelo
  private async assertAvailability(branchId: string, carModelId: string, start: Date, end: Date) {
    const inv = await this.prisma.inventory.findUnique({
      where: { branchId_carModelId: { branchId, carModelId } },
    });
    if (!inv) throw new BadRequestException('No inventory for branch and car model');

    const overlapping = await this.prisma.reservation.count({
      where: {
        branchId, carModelId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        startDate: { lt: end },
        endDate:   { gt: start },
      },
    });

    if (overlapping >= inv.quantity) throw new ConflictException('No availability');
  }

  // 2) Selección de mejor descuento
  private async pickBestDiscount(customerId: string, subtotal: Prisma.Decimal) {
    const now = new Date();
    const discounts = await this.prisma.discount.findMany({
      where: { customerId, active: true, startsAt: { lte: now }, endsAt: { gte: now } },
    });

    let best = null as (typeof discounts)[number] | null;
    let bestAmount = new Prisma.Decimal(0);

    for (const d of discounts) {
      const amount =
        d.type === 'PERCENTAGE'
          ? subtotal.mul(d.value).div(100)
          : Prisma.Decimal.min(subtotal, new Prisma.Decimal(d.value));
      if (amount.greaterThan(bestAmount)) {
        bestAmount = amount;
        best = d;
      }
    }
    return { best, bestAmount };
  }

  // 3) Crear reserva
  async create(dto: { branchId: string; carModelId: string; startDate: string; endDate: string }, user: any) {
    const start = new Date(dto.startDate);
    const end   = new Date(dto.endDate);
    if (isNaN(+start) || isNaN(+end) || start >= end) throw new BadRequestException('Invalid date range');

    await this.assertAvailability(dto.branchId, dto.carModelId, start, end);

    const model = await this.prisma.carModel.findUnique({ where: { id: dto.carModelId } });
    if (!model) throw new BadRequestException('CarModel not found');

    const msPerDay = 1000 * 60 * 60 * 24;
    const days = Math.ceil((+end - +start) / msPerDay);
    const subtotal = new Prisma.Decimal(model.dailyRate).mul(days);

    const { best, bestAmount } = await this.pickBestDiscount(user.sub, subtotal);
    const total = subtotal.sub(bestAmount);

    return this.prisma.reservation.create({
      data: {
        customerId: user.sub,
        branchId: dto.branchId,
        carModelId: dto.carModelId,
        startDate: start,
        endDate: end,
        status: 'CONFIRMED',
        dailyRateAtBooking: model.dailyRate as any,
        days,
        subtotal: subtotal as any,
        discountId: best?.id ?? null,
        discountAmount: bestAmount as any,
        total: total as any,
      },
    });
  }

  // 4) Mis reservas (cliente)
  listMine(customerId: string) {
    return this.prisma.reservation.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // 5) Cancelar (cliente)
  async cancel(id: string, user: any) {
    const r = await this.prisma.reservation.findUnique({ where: { id } });
    if (!r) throw new NotFoundException();
    if (r.customerId !== user.sub) throw new ForbiddenException();

    const now = new Date();
    const hoursToStart = (+r.startDate - +now) / 36e5;
    if (hoursToStart < 0) throw new BadRequestException('Already started');

    // Calculamos fee pero en esta versión solo cambiamos estado.
    // Si querés, podés guardar fee en un campo extra (p.ej. cancellationFee).
    // 48h+: 0% ; 24–48h: 25% ; <24h: 50%
    // const fee =
    //   hoursToStart < 24 ? (r.subtotal as any as Prisma.Decimal).mul(0.5)
    //   : hoursToStart < 48 ? (r.subtotal as any as Prisma.Decimal).mul(0.25)
    //   : new Prisma.Decimal(0);

    return this.prisma.reservation.update({
      where: { id },
      data: { status: 'CANCELED' },
    });
  }

  // (Bonus admin) Listado global
  listAll(filters: any) {
    const where: any = {};
    if (filters.branchId) where.branchId = filters.branchId;
    if (filters.status) where.status = filters.status;
    if (filters.customerId) where.customerId = filters.customerId;

    return this.prisma.reservation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }
}
