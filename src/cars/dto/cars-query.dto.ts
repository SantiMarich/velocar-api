import { IsDateString, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';

export class CarsQueryDto {
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsInt() seats?: number;
  @IsOptional() @IsString() transmission?: string;
  @IsOptional() @IsString() fuel?: string;

  @IsOptional() @IsUUID() branchId?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;

  @IsOptional() @IsInt() page?: number;
  @IsOptional() @IsInt() pageSize?: number;
  @IsOptional() @IsString() sort?: string;
}
