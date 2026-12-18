import { PaymentMethod } from "@hotel-suite/db";
import { IsEnum, IsInt, IsString, Min, MinLength } from "class-validator";

export class CreateVendorPaymentDto {
  @IsString()
  @MinLength(1)
  vendorBillId!: string;

  @IsInt()
  @Min(1)
  amountPaise!: number;

  @IsEnum(PaymentMethod)
  method!: PaymentMethod;
}
