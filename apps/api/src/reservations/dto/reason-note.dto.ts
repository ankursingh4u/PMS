import { IsOptional, IsString } from "class-validator";

export class ReasonNoteDto {
  @IsOptional()
  @IsString()
  reason?: string;
}
