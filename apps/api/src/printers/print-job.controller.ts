import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { NoTenant } from "../common/decorators/no-tenant.decorator";
import { PrintBridgeGuard } from "./print-bridge.guard";
import { PrintJobService } from "./print-job.service";
import { ReportPrintJobDto } from "./dto/report-print-job.dto";

/** Service-to-service only — see PrintBridgeGuard for the auth model. */
@Controller("print-jobs")
@NoTenant()
@UseGuards(PrintBridgeGuard)
export class PrintJobController {
  constructor(private readonly printJobs: PrintJobService) {}

  @Get("poll")
  poll() {
    return this.printJobs.claimNext();
  }

  @Post(":id/report")
  report(@Param("id") id: string, @Body() dto: ReportPrintJobDto) {
    return this.printJobs.report(id, dto.status, dto.error);
  }
}
