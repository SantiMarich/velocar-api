import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  upsert(dto: { branchId: string; carModelId: string; quantity: number }) {
    const { branchId, carModelId, quantity } = dto;
    return this.prisma.inventory.upsert({
      where: { branchId_carModelId: { branchId, carModelId } },
      update: { quantity },
      create: { branchId, carModelId, quantity },
    });
  }

  async checkAvailability(params: { branchId: string; carModelId: string; startDate: string; endDate: string }) {
    const { branchId, carModelId, startDate, endDate } = params;

    const start = new Date(startDate);
    const end   = new Date(endDate);
    if (isNaN(+start) || isNaN(+end) || start >= end) {
      throw new BadRequestException('Invalid date range');
    }

    const inv = await this.prisma.inventory.findUnique({
      where: { branchId_carModelId: { branchId, carModelId } },
    });
    if (!inv) throw new BadRequestException('No inventory for branch and car model');

    const overlapping = await this.prisma.reservation.count({
      where: {
        branchId, carModelId,
        status: { in: ['PENDING','CONFIRMED'] },
        startDate: { lt: end },
        endDate:   { gt: start },
      },
    });

    const available = inv.quantity - overlapping;
    return {
      branchId, carModelId,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      capacity: inv.quantity,
      reserved: overlapping,
      available,
    };
  }
}
