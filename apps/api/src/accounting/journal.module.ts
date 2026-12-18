import { Module } from "@nestjs/common";
import { JournalService } from "./journal.service";
import { BusinessDayService } from "./business-day.service";

@Module({
  providers: [JournalService, BusinessDayService],
  exports: [JournalService, BusinessDayService],
})
export class JournalModule {}
