import { OrderSource } from "@hotel-suite/db";
import { IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class CreateOrderDto {
  /** Client-generated idempotency key — see OrderService.create for the no-double-order upsert. */
  @IsString()
  @MinLength(1)
  clientOrderId!: string;

  @IsString()
  @MinLength(1)
  outletId!: string;

  @IsOptional()
  @IsString()
  tableId?: string;

  @IsOptional()
  @IsString()
  reservationId?: string;

  @IsOptional()
  @IsString()
  guestId?: string;

  @IsEnum(OrderSource)
  source!: OrderSource;
}
