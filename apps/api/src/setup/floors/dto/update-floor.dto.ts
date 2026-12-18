import { IsBoolean, IsInt, IsOptional, IsString, MinLength } from "class-validator";

export class UpdateFloorDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  disabled?: boolean;
}
