import { IsBoolean, IsOptional, IsString, MinLength } from "class-validator";

export class UpdateItemDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  unit?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  defaultStoreId?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
