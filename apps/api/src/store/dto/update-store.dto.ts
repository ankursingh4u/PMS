import { StoreType } from "@hotel-suite/db";
import { IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class UpdateStoreDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsEnum(StoreType)
  type?: StoreType;
}
