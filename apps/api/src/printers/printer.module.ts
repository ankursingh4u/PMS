import { Module } from "@nestjs/common";
import { PrinterController } from "./printer.controller";
import { PrinterService } from "./printer.service";
import { PrinterRouteController } from "./printer-route.controller";
import { PrinterRouteService } from "./printer-route.service";
import { PrintJobController } from "./print-job.controller";
import { PrintJobService } from "./print-job.service";
import { PrintBridgeGuard } from "./print-bridge.guard";

@Module({
  controllers: [PrinterController, PrinterRouteController, PrintJobController],
  providers: [PrinterService, PrinterRouteService, PrintJobService, PrintBridgeGuard],
  exports: [PrinterService, PrinterRouteService],
})
export class PrinterModule {}
