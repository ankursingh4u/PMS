import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsString, MinLength, ValidateNested } from "class-validator";
import { ReceiveGoodsLineDto } from "./receive-goods.dto";

export class CreateDirectReceiptDto {
  @IsString()
  @MinLength(1)
  vendorId!: string;

  @IsString()
  @MinLength(1)
  storeId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReceiveGoodsLineDto)
  lines!: ReceiveGoodsLineDto[];
}
