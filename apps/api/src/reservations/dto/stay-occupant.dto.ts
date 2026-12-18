import { GuestIdType } from "@hotel-suite/db";
import { IsDateString, IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class StayOccupantDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsEnum(GuestIdType)
  idType?: GuestIdType;

  @IsOptional()
  @IsString()
  idNumber?: string;

  @IsOptional()
  @IsDateString()
  idExpiry?: string;
}
