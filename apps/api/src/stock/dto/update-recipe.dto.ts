import { Type } from "class-transformer";
import { IsArray, IsNumber, IsString, Min, MinLength, ValidateNested } from "class-validator";

export class RecipeLineDto {
  @IsString()
  @MinLength(1)
  itemId!: string;

  @IsNumber()
  @Min(0.001)
  quantityPerServing!: number;
}

export class UpdateRecipeDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecipeLineDto)
  lines!: RecipeLineDto[];
}
