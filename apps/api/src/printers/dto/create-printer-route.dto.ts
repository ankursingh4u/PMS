import { Station } from "@hotel-suite/db";
import { IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class CreatePrinterRouteDto {
  @IsString()
  @MinLength(1)
  outletId!: string;

  @IsEnum(Station)
  station!: Station;

  @IsString()
  @MinLength(1)
  printerId!: string;

  @IsOptional()
  @IsString()
  fallbackPrinterId?: string;
}
