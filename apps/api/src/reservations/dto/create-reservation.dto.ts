import { Type } from "class-transformer";
import { IsArray, IsDateString, IsInt, IsOptional, IsString, Min, ValidateNested } from "class-validator";
import { StayOccupantDto } from "./stay-occupant.dto";

export class CreateReservationDto {
  @IsString()
  guestId!: string;

  @IsString()
  roomTypeId!: string;

  @IsDateString()
  checkIn!: string;

  @IsDateString()
  checkOut!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  adults?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  children?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StayOccupantDto)
  occupants?: StayOccupantDto[];
}
