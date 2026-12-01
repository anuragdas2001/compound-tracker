import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class RecoverStreakDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsNotEmpty()
  @IsString()
  habitId!: string;

  @IsNotEmpty()
  @IsString()
  missedDate!: string;
}
