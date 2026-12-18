import { PaymentMethod } from "@hotel-suite/db";
import { IsEnum, IsInt, IsOptional, IsPositive, IsString } from "class-validator";

export class AddPaymentDto {
  @IsInt()
  @IsPositive()
  amountPaise!: number;

  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @IsOptional()
  @IsString()
  reference?: string;
}
