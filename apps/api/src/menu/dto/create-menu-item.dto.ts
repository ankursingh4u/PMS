import { Station } from "@hotel-suite/db";
import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { ModifierGroupDto } from "./modifier-group.dto";

export class CreateMenuItemDto {
  @IsString()
  @MinLength(1)
  outletId!: string;

  @IsString()
  @MinLength(1)
  categoryId!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsInt()
  @Min(0)
  pricePaise!: number;

  @IsOptional()
  @IsString()
  taxRateId?: string;

  @IsOptional()
  @IsEnum(Station)
  station?: Station;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ModifierGroupDto)
  modifierGroups?: ModifierGroupDto[];
}
