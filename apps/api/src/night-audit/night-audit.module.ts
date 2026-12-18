import { Module } from "@nestjs/common";
import { FolioModule } from "../folios/folio.module";
import { NightAuditController } from "./night-audit.controller";
import { NightAuditService } from "./night-audit.service";

@Module({
  imports: [FolioModule],
  controllers: [NightAuditController],
  providers: [NightAuditService],
})
export class NightAuditModule {}
