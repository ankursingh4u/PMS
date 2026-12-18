import { IsIn, IsInt, IsOptional, IsPositive, IsString, MinLength, ValidateIf } from "class-validator";

export class AddFolioLineDto {
  @IsIn(["charge", "discount"])
  lineType!: "charge" | "discount";

  @IsString()
  @MinLength(1)
  chargeCategory!: string;

  @IsString()
  @MinLength(1)
  description!: string;

  @IsInt()
  @IsPositive()
  amountPaise!: number;

  @IsOptional()
  @IsString()
  taxRateId?: string;

  @ValidateIf((o) => o.lineType === "discount")
  @IsString()
  reasonCodeId?: string;

  @IsOptional()
  @IsString()
  reasonNote?: string;
}
