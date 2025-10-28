import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { UpsertInventoryDto } from './dto/upsert-inventory.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiOperation, ApiBody, ApiQuery } from '@nestjs/swagger';

@ApiTags('admin/inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('employee')
@Controller('admin/inventory')
export class InventoryController {
  constructor(private inventory: InventoryService) {}

  @ApiOperation({ summary: 'Upsert de inventario (branch+model)' })
  @ApiBody({
    schema: {
      example: {
        branchId: 'UUID-branch',
        carModelId: 'UUID-model',
        quantity: 5
      }
    }
  })
  @Post()
  upsert(@Body() dto: UpsertInventoryDto) {
    return this.inventory.upsert(dto);
  }

  @ApiOperation({ summary: 'Disponibilidad puntual por rango' })
  @ApiQuery({ name: 'branchId' }) @ApiQuery({ name: 'carModelId' })
  @ApiQuery({ name: 'startDate', description: 'ISO' })
  @ApiQuery({ name: 'endDate', description: 'ISO' })
  @Get('availability')
  availability(@Query('branchId') branchId: string,
               @Query('carModelId') carModelId: string,
               @Query('startDate') startDate: string,
               @Query('endDate') endDate: string) {
    return this.inventory.checkAvailability({ branchId, carModelId, startDate, endDate });
  }
}
