import { IsNumber, IsString, Min, MinLength } from "class-validator";

export class CreateWastageDto {
  @IsString()
  @MinLength(1)
  storeId!: string;

  @IsString()
  @MinLength(1)
  itemId!: string;

  @IsNumber()
  @Min(0.001)
  quantity!: number;

  @IsString()
  @MinLength(1)
  reasonNote!: string;
}
