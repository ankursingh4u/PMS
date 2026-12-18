import { IsOptional, IsString } from "class-validator";

export class VoidLineDto {
  @IsString()
  reasonCodeId!: string;

  @IsOptional()
  @IsString()
  reasonNote?: string;
}
