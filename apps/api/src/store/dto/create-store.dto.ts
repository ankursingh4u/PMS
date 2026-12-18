import { StoreType } from "@hotel-suite/db";
import { IsEnum, IsString, MinLength } from "class-validator";

export class CreateStoreDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsEnum(StoreType)
  type!: StoreType;
}
