import { Injectable } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { BusinessDayService } from "../accounting";
import { CashierShiftService } from "../accounts-api/cashier-shift.service";

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/**
 * Entirely read-only aggregations over JournalLine/Invoice/Bill — no new
 * tables, per the Kamra research's finding that this reporting layer is
 * purely derived, not a mechanic of its own.
 */
@Injectable()
export class ReportsService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly businessDay: BusinessDayService,
    private readonly cashierShifts: CashierShiftService
  ) {}

  /** Taxable amount + CGST/SGST/IGST grouped by month — an internal summary an accountant works from, not the GSTN portal's exact schema. */
  async gstSummary(from?: string, to?: string) {
    const gte = from ? new Date(from) : undefined;
    const lte = to ? new Date(to) : undefined;

    const invoices = await this.db.client.invoice.findMany({
      where: { issuedAt: { gte, lte } },
      select: { issuedAt: true, taxableAmount: true, cgstAmount: true, sgstAmount: true, igstAmount: true },
    });
    const bills = await this.db.client.bill.findMany({
      where: { status: "settled", settledAt: { gte, lte } },
      select: { settledAt: true, taxableAmount: true, cgstAmount: true, sgstAmount: true, igstAmount: true },
    });

    const byMonth = new Map<string, { taxable: number; cgst: number; sgst: number; igst: number }>();
    const addTo = (date: Date | null, row: { taxableAmount: number; cgstAmount: number; sgstAmount: number; igstAmount: number }) => {
      if (!date) return;
      const key = date.toISOString().slice(0, 7);
      const bucket = byMonth.get(key) ?? { taxable: 0, cgst: 0, sgst: 0, igst: 0 };
      bucket.taxable += row.taxableAmount;
      bucket.cgst += row.cgstAmount;
      bucket.sgst += row.sgstAmount;
      bucket.igst += row.igstAmount;
      byMonth.set(key, bucket);
    };
    for (const inv of invoices) addTo(inv.issuedAt, inv);
    for (const bill of bills) addTo(bill.settledAt, bill);

    return [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, v]) => ({ month, ...v, total: v.taxable + v.cgst + v.sgst + v.igst }));
  }

  /** Revenue/expense buckets straight from the GL — this is the whole point of having a real ledger instead of scanning raw source tables. */
  async profitAndLoss(from?: string, to?: string) {
    const gte = from ? new Date(from) : undefined;
    const lte = to ? new Date(to) : undefined;

    const lines = await this.db.client.journalLine.findMany({
      where: { journalEntry: { businessDate: { gte, lte } } },
      include: { account: true },
    });

    const byAccount = new Map<string, { name: string; type: string; debit: number; credit: number }>();
    for (const line of lines) {
      const bucket = byAccount.get(line.account.code) ?? {
        name: line.account.name,
        type: line.account.type,
        debit: 0,
        credit: 0,
      };
      bucket.debit += line.debitPaise;
      bucket.credit += line.creditPaise;
      byAccount.set(line.account.code, bucket);
    }

    const revenue: { name: string; amountPaise: number }[] = [];
    const expense: { name: string; amountPaise: number }[] = [];
    let totalRevenuePaise = 0;
    let totalExpensePaise = 0;
    for (const bucket of byAccount.values()) {
      if (bucket.type === "revenue") {
        const amount = bucket.credit - bucket.debit;
        revenue.push({ name: bucket.name, amountPaise: amount });
        totalRevenuePaise += amount;
      } else if (bucket.type === "expense") {
        const amount = bucket.debit - bucket.credit;
        expense.push({ name: bucket.name, amountPaise: amount });
        totalExpensePaise += amount;
      }
    }

    return { revenue, expense, totalRevenuePaise, totalExpensePaise, netProfitPaise: totalRevenuePaise - totalExpensePaise };
  }

  async dashboard() {
    const businessDate = await this.businessDay.getCurrentDate();
    const nextDay = addDays(businessDate, 1);
    const from30 = addDays(businessDate, -29);

    const [todayRevenueLines, roomsTotal, roomsOccupied, fbToday, openShifts, last30Lines] = await Promise.all([
      this.db.client.journalLine.findMany({
        where: { journalEntry: { businessDate }, account: { type: "revenue" } },
      }),
      this.db.client.room.count(),
      this.db.client.reservation.count({ where: { status: "checked_in" } }),
      this.db.client.bill.aggregate({
        where: { status: "settled", settledAt: { gte: businessDate, lt: nextDay } },
        _sum: { totalAmount: true },
      }),
      this.db.client.cashierShift.findMany({ where: { status: "open" } }),
      this.db.client.journalLine.findMany({
        where: { journalEntry: { businessDate: { gte: from30 } }, account: { type: "revenue" } },
        include: { journalEntry: true },
      }),
    ]);

    const todayRevenuePaise = todayRevenueLines.reduce((s, l) => s + l.creditPaise - l.debitPaise, 0);
    const occupancyPercent = roomsTotal > 0 ? Math.round((roomsOccupied / roomsTotal) * 100) : 0;

    const cashInHandPaise = (
      await Promise.all(openShifts.map((shift) => this.cashierShifts.computeExpectedCashPaise(shift)))
    ).reduce((s, v) => s + v, 0);

    const alerts: string[] = [];
    if (openShifts.length) alerts.push(`${openShifts.length} cashier shift(s) open`);

    const byDate = new Map<string, number>();
    for (const line of last30Lines) {
      const key = line.journalEntry.businessDate.toISOString().slice(0, 10);
      byDate.set(key, (byDate.get(key) ?? 0) + line.creditPaise - line.debitPaise);
    }
    const last30Days = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, revenuePaise]) => ({ date, revenuePaise }));

    return {
      businessDate,
      todayRevenuePaise,
      occupancyPercent,
      fbSalesPaise: fbToday._sum.totalAmount ?? 0,
      cashInHandPaise,
      alerts,
      last30Days,
    };
  }
}
