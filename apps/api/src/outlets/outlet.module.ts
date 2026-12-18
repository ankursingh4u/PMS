import { Module } from "@nestjs/common";
import { QrTokenModule } from "../qr/qr-token.module";
import { OutletController } from "./outlet.controller";
import { OutletService } from "./outlet.service";
import { DiningTableController } from "./dining-table.controller";
import { DiningTableService } from "./dining-table.service";

@Module({
  imports: [QrTokenModule],
  controllers: [OutletController, DiningTableController],
  providers: [OutletService, DiningTableService],
  exports: [OutletService, DiningTableService],
})
export class OutletModule {}
