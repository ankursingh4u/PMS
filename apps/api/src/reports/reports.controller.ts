import { Controller, Get, Query } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { ReportsService } from "./reports.service";

@Controller("reports")
@RequirePermission("reports.view")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get("gst-summary")
  gstSummary(@Query("from") from?: string, @Query("to") to?: string) {
    return this.reports.gstSummary(from, to);
  }

  @Get("profit-loss")
  profitAndLoss(@Query("from") from?: string, @Query("to") to?: string) {
    return this.reports.profitAndLoss(from, to);
  }

  @Get("dashboard")
  dashboard() {
    return this.reports.dashboard();
  }
}
