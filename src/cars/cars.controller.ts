import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CarsService } from './cars.service';
import { CreateCarDto } from './dto/create-car.dto';
import { CarsQueryDto } from './dto/cars-query.dto';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiQuery, ApiOkResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('cars')
@Controller()
export class CarsController {
  constructor(private cars: CarsService) {}

  @ApiOperation({
    summary: 'Lista modelos disponibles',
    description:
      'Lista todos los modelos. Si se envían branchId, startDate y endDate, devuelve solo los modelos con disponibilidad > 0 para ese rango, incluyendo el campo `available`.',
  })
  @ApiQuery({ name: 'brand', required: false, description: 'Filtra por marca (ej. Toyota)' })
  @ApiQuery({ name: 'seats', required: false, type: Number, description: 'Cantidad de asientos' })
  @ApiQuery({
    name: 'transmission',
    required: false,
    enum: ['AUTO', 'MANUAL'],
    type: String,
    description: 'Tipo de transmisión',
  })
  @ApiQuery({
    name: 'fuel',
    required: false,
    enum: ['GASOLINE', 'DIESEL', 'HYBRID', 'EV'],
    type: String,
    description: 'Tipo de combustible',
  })
  @ApiQuery({ name: 'branchId', required: false, description: 'UUID de la sucursal' })
  @ApiQuery({ name: 'startDate', required: false, description: 'Fecha inicio (ISO string)' })
  @ApiQuery({ name: 'endDate', required: false, description: 'Fecha fin (ISO string)' })
  @ApiOkResponse({
    description: 'Lista de modelos. Si se envían fechas, incluye el campo `available` con cantidad disponible.',
  })
  @Get('cars')
  list(@Query() q: CarsQueryDto) {
    return this.cars.list(q);
  }

  @ApiOperation({ summary: 'Detalle de un modelo específico' })
  @ApiOkResponse({ description: 'Datos del modelo seleccionado' })
  @Get('cars/:id')
  findOne(@Param('id') id: string) {
    return this.cars.findOne(id);
  }

  @ApiOperation({ summary: 'Alta de nuevo modelo (admin)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('employee')
  @ApiOkResponse({ description: 'Modelo creado correctamente' })
  @Post('admin/cars')
  create(@Body() dto: CreateCarDto) {
    return this.cars.create(dto);
  }
}
