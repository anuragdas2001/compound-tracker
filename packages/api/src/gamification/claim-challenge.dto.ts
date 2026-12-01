import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class ClaimChallengeDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsNotEmpty()
  @IsString()
  challengeKey!: string;
}
