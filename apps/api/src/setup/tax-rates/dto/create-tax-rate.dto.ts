import { IsNumber, IsOptional, IsString, Max, Min, MinLength } from "class-validator";

export class CreateTaxRateDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  ratePercent!: number;

  @IsOptional()
  @IsString()
  hsnSac?: string;
}
