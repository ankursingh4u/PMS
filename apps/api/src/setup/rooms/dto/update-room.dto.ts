import { HousekeepingStatus } from "@hotel-suite/db";
import { IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class UpdateRoomDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  roomNumber?: string;

  @IsOptional()
  @IsString()
  roomTypeId?: string;

  @IsOptional()
  @IsString()
  floorId?: string;

  @IsOptional()
  @IsEnum(HousekeepingStatus)
  housekeepingStatus?: HousekeepingStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}
