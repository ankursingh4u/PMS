import { Module } from "@nestjs/common";
import { JournalModule } from "../accounting";
import { StockLedgerModule } from "../stock/stock-ledger.module";
import { OrderController } from "./order.controller";
import { OrderService } from "./order.service";

@Module({
  imports: [JournalModule, StockLedgerModule],
  controllers: [OrderController],
  providers: [OrderService],
  exports: [OrderService],
})
export class OrderModule {}
