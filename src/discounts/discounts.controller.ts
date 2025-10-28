import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { DiscountsService } from './discounts.service';
import { CreateDiscountDto } from './dto/create-discount.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiOperation, ApiBody } from '@nestjs/swagger';

@ApiTags('admin/discounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('employee')
@Controller('admin/discounts')
export class DiscountsController {
  constructor(private discounts: DiscountsService) {}

  @ApiOperation({ summary: 'Crear descuento por cliente' })
  @ApiBody({
    schema: {
      example: {
        customerId: 'UUID-customer',
        name: 'Black Friday 15%',
        type: 'PERCENTAGE',
        value: 15,
        startsAt: '2025-11-01T00:00:00Z',
        endsAt: '2025-11-30T23:59:59Z',
        active: true
      }
    }
  })
  @Post()
  create(@Body() dto: CreateDiscountDto) {
    return this.discounts.create(dto);
  }
}
