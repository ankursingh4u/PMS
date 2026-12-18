import { IsInt, Min } from "class-validator";

export class CloseCashierShiftDto {
  @IsInt()
  @Min(0)
  countedCashPaise!: number;
}
