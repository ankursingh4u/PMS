import { Module } from "@nestjs/common";
import { JournalModule } from "../accounting";
import { StockLedgerModule } from "../stock/stock-ledger.module";
import { PurchaseOrderController } from "./purchase-order.controller";
import { PurchaseOrderService } from "./purchase-order.service";
import { GoodsReceiptController } from "./goods-receipt.controller";
import { GoodsReceiptService } from "./goods-receipt.service";

@Module({
  imports: [JournalModule, StockLedgerModule],
  controllers: [PurchaseOrderController, GoodsReceiptController],
  providers: [PurchaseOrderService, GoodsReceiptService],
  exports: [PurchaseOrderService, GoodsReceiptService],
})
export class PurchaseOrderModule {}
