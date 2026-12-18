import { GuestIdType } from "@hotel-suite/db";
import { IsDateString, IsEmail, IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class UpdateGuestDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsEnum(GuestIdType)
  idType?: GuestIdType;

  @IsOptional()
  @IsString()
  idNumber?: string;

  @IsOptional()
  @IsDateString()
  idExpiry?: string;

  @IsOptional()
  @IsString()
  nationality?: string;

  @IsOptional()
  @IsString()
  address?: string;
}
