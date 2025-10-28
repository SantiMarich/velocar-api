import { IsInt, IsOptional, IsString, IsNumber } from 'class-validator';

export class CreateCarDto {
  @IsString() brand!: string;
  @IsString() model!: string;
  @IsInt() year!: number;
  @IsOptional() @IsInt() seats?: number;
  @IsOptional() @IsString() transmission?: string;
  @IsOptional() @IsString() fuel?: string;
  @IsNumber() dailyRate!: number;
}
