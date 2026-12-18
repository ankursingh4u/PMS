import { Injectable } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";

/**
 * Every day-to-day posting (goods receipt, wastage, vendor payment, cashier
 * close) stamps its journal entry with the hotel's current OPEN business
 * date, not wall-clock "now" — a hotel operating late at night, before that
 * night's audit has run, is still operating on the prior business date.
 */
@Injectable()
export class BusinessDayService {
  constructor(private readonly db: TenantPrismaService) {}

  async getCurrentDate(): Promise<Date> {
    const open = await this.db.client.businessDay.findFirst({
      where: { status: "open" },
      orderBy: { date: "desc" },
    });
    return open?.date ?? new Date(new Date().toISOString().slice(0, 10));
  }
}
