import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { FolioService } from "../folios/folio.service";

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

@Injectable()
export class NightAuditService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly folios: FolioService
  ) {}

  /** Non-blocking warnings for the UI to show before staff commit to closing. */
  async precheck() {
    const current = await this.db.client.businessDay.findFirst({
      where: { status: "open" },
      orderBy: { date: "desc" },
    });
    const [openShifts, inHouse, openBills] = await Promise.all([
      this.db.client.cashierShift.findMany({ where: { status: "open" }, include: { user: true } }),
      this.db.client.reservation.findMany({ where: { status: "checked_in" }, include: { guest: true, room: true } }),
      this.db.client.bill.count({ where: { status: "open" } }),
    ]);

    const warnings: string[] = [];
    if (openShifts.length) {
      warnings.push(`${openShifts.length} cashier shift(s) still open: ${openShifts.map((s) => s.user.name).join(", ")}`);
    }
    if (openBills > 0) {
      warnings.push(`${openBills} restaurant bill(s) still open`);
    }

    return {
      businessDate: current?.date ?? null,
      inHouseCount: inHouse.length,
      inHouseStays: inHouse.map((r) => ({ guestName: r.guest.name, roomNumber: r.room?.roomNumber ?? null })),
      openShiftsCount: openShifts.length,
      openBillsCount: openBills,
      warnings,
    };
  }

  /**
   * Posts nightly charges for every in-house stay up through the closing
   * date (Phase 2's postNightlyCharges, idempotent per night), asserts the
   * day's journal entries balance, then closes the current BusinessDay and
   * opens the next one. Re-running while the same day is still open and
   * already closed by a concurrent request is a no-op (FOR UPDATE on the
   * business_day row serializes a genuine race); after a day closes, "the
   * current open day" is always the next one, so there's no way to
   * double-close the same day through this endpoint.
   */
  async close(userId: string) {
    const current = await this.db.client.businessDay.findFirst({
      where: { status: "open" },
      orderBy: { date: "desc" },
    });
    if (!current) throw new BadRequestException("No open business day found");

    const nextDate = addDays(current.date, 1);

    const inHouse = await this.db.client.reservation.findMany({ where: { status: "checked_in" } });
    let postedCount = 0;
    for (const reservation of inHouse) {
      const posted = await this.folios.postNightlyCharges(reservation.id, nextDate, userId);
      postedCount += posted.length;
    }

    return this.db.transaction(async (tx) => {
      const rows = await tx.$queryRaw<any[]>`SELECT * FROM business_day WHERE id = ${current.id} FOR UPDATE`;
      const row = rows[0];
      if (!row) throw new NotFoundException("Business day not found");
      if (row.status === "closed") {
        return { alreadyClosed: true, businessDate: current.date, postedCount: 0, totalDebitPaise: 0, totalCreditPaise: 0 };
      }

      const agg = await tx.journalLine.aggregate({
        where: { journalEntry: { hotelId: row.hotel_id, businessDate: current.date } },
        _sum: { debitPaise: true, creditPaise: true },
      });
      const totalDebitPaise = agg._sum.debitPaise ?? 0;
      const totalCreditPaise = agg._sum.creditPaise ?? 0;
      if (totalDebitPaise !== totalCreditPaise) {
        throw new Error(
          `Business day ${current.date.toISOString().slice(0, 10)} does not balance: debit ${totalDebitPaise} paise != credit ${totalCreditPaise} paise`
        );
      }

      await tx.businessDay.update({
        where: { id: current.id },
        data: { status: "closed", closedAt: new Date(), closedByUserId: userId },
      });
      await tx.businessDay.upsert({
        where: { hotelId_date: { hotelId: row.hotel_id, date: nextDate } },
        update: {},
        create: { hotelId: row.hotel_id, date: nextDate, status: "open" },
      });

      await this.activityLog.recordTx(tx, row.hotel_id, {
        action: "close",
        entityType: "business_day",
        entityId: current.id,
        after: { totalDebitPaise, totalCreditPaise, postedCount },
      });

      return { alreadyClosed: false, businessDate: current.date, postedCount, totalDebitPaise, totalCreditPaise };
    });
  }
}
