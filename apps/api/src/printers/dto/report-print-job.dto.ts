import { IsIn, IsOptional, IsString } from "class-validator";

export class ReportPrintJobDto {
  @IsIn(["printed", "failed"])
  status!: "printed" | "failed";

  @IsOptional()
  @IsString()
  error?: string;
}
