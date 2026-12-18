import { Module } from "@nestjs/common";
import { JournalModule } from "../accounting";
import { AccountsModule } from "../accounts-api/accounts.module";
import { ReportsController } from "./reports.controller";
import { ReportsService } from "./reports.service";

@Module({
  imports: [JournalModule, AccountsModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
