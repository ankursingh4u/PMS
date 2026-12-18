import { IsInt, IsOptional, IsPositive, IsString } from "class-validator";

export class AddRefundDto {
  @IsInt()
  @IsPositive()
  amountPaise!: number;

  @IsOptional()
  @IsString()
  paymentId?: string;

  @IsString()
  reasonCodeId!: string;

  @IsOptional()
  @IsString()
  reasonNote?: string;
}
