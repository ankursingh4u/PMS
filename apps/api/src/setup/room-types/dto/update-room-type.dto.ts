import { IsInt, IsOptional, IsString, Min, MinLength } from "class-validator";

export class UpdateRoomTypeDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  code?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  basePrice?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  baseOccupancy?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  extraAdultPrice?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  extraBedPrice?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxOccupancy?: number;

  @IsOptional()
  @IsString()
  taxRateId?: string;
}
