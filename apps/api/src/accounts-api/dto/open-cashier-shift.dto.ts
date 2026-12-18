import { IsInt, IsOptional, Min } from "class-validator";

export class OpenCashierShiftDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  openingFloatPaise?: number;
}
