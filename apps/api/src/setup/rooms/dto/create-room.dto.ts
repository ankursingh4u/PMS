import { HousekeepingStatus } from "@hotel-suite/db";
import { IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class CreateRoomDto {
  @IsString()
  @MinLength(1)
  roomNumber!: string;

  @IsString()
  roomTypeId!: string;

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
