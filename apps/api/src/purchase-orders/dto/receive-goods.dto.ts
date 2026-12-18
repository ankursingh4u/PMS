import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsInt, IsNumber, IsString, Min, MinLength, ValidateNested } from "class-validator";

export class ReceiveGoodsLineDto {
  @IsString()
  @MinLength(1)
  itemId!: string;

  @IsNumber()
  @Min(0.001)
  quantity!: number;

  @IsInt()
  @Min(0)
  pricePaise!: number;
}

export class ReceiveGoodsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReceiveGoodsLineDto)
  lines!: ReceiveGoodsLineDto[];
}
