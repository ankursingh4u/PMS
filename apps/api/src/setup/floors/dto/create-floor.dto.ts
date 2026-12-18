import { IsBoolean, IsInt, IsOptional, IsString, MinLength } from "class-validator";

export class CreateFloorDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  disabled?: boolean;
}
