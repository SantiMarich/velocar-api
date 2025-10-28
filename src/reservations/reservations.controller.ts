import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ReservationsService } from './reservations.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiOperation, ApiBody, ApiOkResponse, ApiParam } from '@nestjs/swagger';

@ApiTags('reservations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class ReservationsController {
  constructor(private reservations: ReservationsService) {}

  @ApiOperation({ summary: 'Crear reserva (verifica disponibilidad y aplica mejor descuento)' })
  @ApiBody({
    schema: {
      example: {
        branchId: 'UUID-branch',
        carModelId: 'UUID-model',
        startDate: '2025-11-01T10:00:00Z',
        endDate: '2025-11-03T10:00:00Z',
      },
    },
  })
  @Roles('customer')
  @Post('reservations')
  create(@Body() dto: CreateReservationDto, @Req() req: any) {
    return this.reservations.create(dto, req.user);
  }

  @ApiOperation({ summary: 'Mis reservas' })
  @Roles('customer')
  @Get('reservations/me')
  mine(@Req() req: any) {
    return this.reservations.listMine(req.user.sub);
  }

  @ApiOperation({ summary: 'Cancelar reserva (48/24h policy)' })
  @ApiParam({ name: 'id', description: 'UUID de reserva' })
  @Roles('customer')
  @Delete('reservations/:id')
  cancel(@Param('id') id: string, @Req() req: any) {
    return this.reservations.cancel(id, req.user);
  }

  @ApiOperation({ summary: 'Listado global de reservas (admin)' })
  @Roles('employee')
  @Get('admin/reservations')
  listAll(@Query() q: any) {
    return this.reservations.listAll(q);
  }
}
