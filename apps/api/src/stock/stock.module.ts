import { Module } from "@nestjs/common";
import { JournalModule } from "../accounting";
import { StockLedgerModule } from "./stock-ledger.module";
import { StockController } from "./stock.controller";
import { StockIssueService } from "./stock-issue.service";
import { WastageService } from "./wastage.service";
import { RecipeLineController } from "./recipe-line.controller";
import { RecipeLineService } from "./recipe-line.service";

@Module({
  imports: [JournalModule, StockLedgerModule],
  controllers: [StockController, RecipeLineController],
  providers: [StockIssueService, WastageService, RecipeLineService],
  exports: [StockIssueService, WastageService, RecipeLineService],
})
export class StockModule {}
