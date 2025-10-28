import { IsBoolean, IsDateString, IsEnum, IsNumber, IsUUID, IsString } from 'class-validator';

export class CreateDiscountDto {
  @IsUUID() customerId!: string;
  @IsString() name!: string;
  @IsEnum(['PERCENTAGE','FIXED'] as any) type!: 'PERCENTAGE' | 'FIXED';
  @IsNumber() value!: number;
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
  @IsBoolean() active!: boolean;
}
