import { IsOptional, IsString } from "class-validator";

export class UpdatePrinterRouteDto {
  @IsOptional()
  @IsString()
  printerId?: string;

  @IsOptional()
  @IsString()
  fallbackPrinterId?: string;
}
