import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class PurchaseItemDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsNotEmpty()
  @IsString()
  itemType!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number;
}
