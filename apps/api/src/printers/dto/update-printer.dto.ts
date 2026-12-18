import { PrinterConnectionType } from "@hotel-suite/db";
import { IsBoolean, IsEnum, IsObject, IsOptional, IsString, MinLength } from "class-validator";

export class UpdatePrinterDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsEnum(PrinterConnectionType)
  connectionType?: PrinterConnectionType;

  @IsOptional()
  @IsObject()
  connectionConfig?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
