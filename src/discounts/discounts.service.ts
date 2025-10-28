import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DiscountsService {
  constructor(private prisma: PrismaService) {}

  create(dto: any) {
    return this.prisma.discount.create({ data: dto });
  }
}
