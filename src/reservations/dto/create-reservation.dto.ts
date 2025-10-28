import { IsDateString, IsUUID } from 'class-validator';

export class CreateReservationDto {
  @IsUUID() branchId!: string;
  @IsUUID() carModelId!: string;
  @IsDateString() startDate!: string;
  @IsDateString() endDate!: string;
}
