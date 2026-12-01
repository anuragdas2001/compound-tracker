import { IsIn, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class FriendRequestDto {
  @IsNotEmpty()
  @IsString()
  friendEmailOrUsername!: string;

  @IsOptional()
  @IsIn(["FRIEND", "FOLLOW"])
  relationType?: "FRIEND" | "FOLLOW";
}

export class RespondFriendRequestDto {
  @IsNotEmpty()
  @IsIn(["ACCEPT", "DECLINE"])
  action!: "ACCEPT" | "DECLINE";
}
