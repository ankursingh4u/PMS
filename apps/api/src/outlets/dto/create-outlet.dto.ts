import { IsBoolean, IsOptional, IsString, MinLength } from "class-validator";

export class CreateOutletDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsString()
  @MinLength(1)
  code!: string;

  @IsOptional()
  @IsString()
  taxRateId?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
