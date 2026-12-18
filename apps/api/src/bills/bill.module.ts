import { Module } from "@nestjs/common";
import { JournalModule } from "../accounting";
import { BillController } from "./bill.controller";
import { BillService } from "./bill.service";

@Module({
  imports: [JournalModule],
  controllers: [BillController],
  providers: [BillService],
  exports: [BillService],
})
export class BillModule {}
