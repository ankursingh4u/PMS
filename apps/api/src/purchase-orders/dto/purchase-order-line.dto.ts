import { IsInt, IsNumber, IsString, Min, MinLength } from "class-validator";

export class PurchaseOrderLineDto {
  @IsString()
  @MinLength(1)
  itemId!: string;

  @IsNumber()
  @Min(0.001)
  quantity!: number;

  @IsInt()
  @Min(0)
  expectedPricePaise!: number;
}
