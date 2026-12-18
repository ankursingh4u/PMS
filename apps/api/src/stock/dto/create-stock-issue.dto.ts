import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsNumber, IsOptional, IsString, Min, MinLength, ValidateNested } from "class-validator";

export class StockIssueLineDto {
  @IsString()
  @MinLength(1)
  itemId!: string;

  @IsNumber()
  @Min(0.001)
  quantity!: number;
}

export class CreateStockIssueDto {
  @IsString()
  @MinLength(1)
  fromStoreId!: string;

  @IsOptional()
  @IsString()
  toStoreId?: string;

  @IsOptional()
  @IsString()
  reasonNote?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockIssueLineDto)
  lines!: StockIssueLineDto[];
}
