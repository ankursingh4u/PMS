import { IsNumber, IsOptional, IsString, Max, Min, MinLength } from "class-validator";

export class UpdateTaxRateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  ratePercent?: number;

  @IsOptional()
  @IsString()
  hsnSac?: string;
}
