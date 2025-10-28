import { IsInt, IsUUID } from 'class-validator';

export class UpsertInventoryDto {
  @IsUUID() branchId!: string;
  @IsUUID() carModelId!: string;
  @IsInt() quantity!: number;
}
