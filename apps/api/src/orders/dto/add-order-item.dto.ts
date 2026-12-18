import { IsArray, IsInt, IsOptional, IsString, Min, MinLength } from "class-validator";

export class AddOrderItemDto {
  @IsString()
  @MinLength(1)
  menuItemId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  modifierIds?: string[];
}
