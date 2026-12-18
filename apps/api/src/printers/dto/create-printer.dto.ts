import { PrinterConnectionType } from "@hotel-suite/db";
import { IsBoolean, IsEnum, IsObject, IsOptional, IsString, MinLength } from "class-validator";

export class CreatePrinterDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsEnum(PrinterConnectionType)
  connectionType!: PrinterConnectionType;

  /** {host, port} for network, {devicePath} for usb, {} for virtual. */
  @IsOptional()
  @IsObject()
  connectionConfig?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
