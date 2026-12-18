import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsString, MinLength, ValidateNested } from "class-validator";
import { PurchaseOrderLineDto } from "./purchase-order-line.dto";

export class CreatePurchaseOrderDto {
  @IsString()
  @MinLength(1)
  vendorId!: string;

  @IsString()
  @MinLength(1)
  storeId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderLineDto)
  lines!: PurchaseOrderLineDto[];
}
