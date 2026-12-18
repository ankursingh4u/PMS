import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsString, MinLength, ValidateNested } from "class-validator";
import { AddOrderItemDto } from "../../orders/dto/add-order-item.dto";

export class CreatePublicOrderDto {
  @IsString()
  @MinLength(1)
  clientOrderId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AddOrderItemDto)
  items!: AddOrderItemDto[];
}
