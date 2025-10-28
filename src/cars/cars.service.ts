import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type ListFilters = {
  brand?: string;
  seats?: number | string;
  transmission?: string;
  fuel?: string;
  branchId?: string;
  startDate?: string;
  endDate?: string;
};

@Injectable()
export class CarsService {
  constructor(private prisma: PrismaService) {}

  async list(filters: ListFilters) {
    // Filtros básicos por atributos del modelo
    const where: any = {};
    if (filters.brand) where.brand = { contains: String(filters.brand), mode: 'insensitive' };
    if (filters.seats) where.seats = Number(filters.seats);
    if (filters.transmission) where.transmission = filters.transmission;
    if (filters.fuel) where.fuel = filters.fuel;

    const models = await this.prisma.carModel.findMany({ where, orderBy: { brand: 'asc' } });

    // Disponibilidad: requiere branchId + startDate + endDate
    const { branchId, startDate, endDate } = filters;
    if (branchId && startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (isNaN(+start) || isNaN(+end) || start >= end) {
        throw new BadRequestException('Invalid date range');
      }

      const result: any[] = [];
      for (const m of models) {
        const inv = await this.prisma.inventory.findUnique({
          where: { branchId_carModelId: { branchId, carModelId: m.id } },
        });
        if (!inv) continue;

        const overlapping = await this.prisma.reservation.count({
          where: {
            branchId,
            carModelId: m.id,
            status: { in: ['PENDING', 'CONFIRMED'] },
            startDate: { lt: end },
            endDate: { gt: start },
          },
        });

        const available = inv.quantity - overlapping;
        if (available > 0) {
          (m as any).available = available;
          (m as any).branchId = branchId;
          result.push(m);
        }
      }
      return result;
    }

    // Sin rango: devolvemos catálogo básico
    return models;
  }

  create(data: any) {
    return this.prisma.carModel.create({ data });
  }

  findOne(id: string) {
    return this.prisma.carModel.findUnique({ where: { id } });
  }
}
