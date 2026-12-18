import { BillPaymentMethod } from "@hotel-suite/db";
import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsEnum, IsInt, Min, ValidateNested } from "class-validator";

export class BillPaymentEntryDto {
  @IsEnum(BillPaymentMethod)
  method!: BillPaymentMethod;

  @IsInt()
  @Min(1)
  amountPaise!: number;
}

export class SettleBillDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => BillPaymentEntryDto)
  payments!: BillPaymentEntryDto[];
}
