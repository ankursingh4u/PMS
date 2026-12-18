import { Module } from "@nestjs/common";
import { InvoiceModule } from "../invoices/invoice.module";
import { FolioController } from "./folio.controller";
import { FolioService } from "./folio.service";

@Module({
  imports: [InvoiceModule],
  controllers: [FolioController],
  providers: [FolioService],
  exports: [FolioService],
})
export class FolioModule {}
