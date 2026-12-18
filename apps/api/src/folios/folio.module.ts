import { Module } from "@nestjs/common";
import { InvoiceModule } from "../invoices/invoice.module";
import { JournalModule } from "../accounting";
import { FolioController } from "./folio.controller";
import { FolioService } from "./folio.service";

@Module({
  imports: [InvoiceModule, JournalModule],
  controllers: [FolioController],
  providers: [FolioService],
  exports: [FolioService],
})
export class FolioModule {}
