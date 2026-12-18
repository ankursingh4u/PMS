import { IsInt, IsOptional, IsString, MinLength } from "class-validator";

export class CreateMenuCategoryDto {
  @IsString()
  @MinLength(1)
  outletId!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}
