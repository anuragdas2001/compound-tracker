import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class UseShieldDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  habitId?: string;

  @IsNotEmpty()
  @IsString()
  missedDate!: string;

  @IsOptional()
  @IsString()
  itemType?: string;
}
