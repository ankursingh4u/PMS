import { IsInt, IsOptional, IsString, Min, MinLength } from "class-validator";

export class CreateDiningTableDto {
  @IsString()
  @MinLength(1)
  label!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  seats?: number;
}
