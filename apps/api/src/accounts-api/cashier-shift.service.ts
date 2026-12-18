import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { JournalService, BusinessDayService, ACCOUNT_CODES, signedLine } from "../accounting";
import { OpenCashierShiftDto } from "./dto/open-cashier-shift.dto";
import { CloseCashierShiftDto } from "./dto/close-cashier-shift.dto";

@Injectable()
export class CashierShiftService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly journal: JournalService,
    private readonly businessDay: BusinessDayService
  ) {}

  list() {
    return this.db.client.cashierShift.findMany({ include: { user: true }, orderBy: { openedAt: "desc" } });
  }

  async findOne(id: string) {
    const shift = await this.db.client.cashierShift.findUnique({ where: { id }, include: { user: true } });
    if (!shift) throw new NotFoundException("Cashier shift not found");
    return shift;
  }

  /** Wrapped in { shift } rather than a bare nullable value — NestJS sends an empty body (not JSON "null") for a plain `null` return, which breaks a naive res.json() caller. */
  async getCurrent(userId: string) {
    const shift = await this.db.client.cashierShift.findFirst({ where: { userId, status: "open" }, include: { user: true } });
    return { shift };
  }

  async open(dto: OpenCashierShiftDto, userId: string) {
    const existing = await this.db.client.cashierShift.findFirst({ where: { userId, status: "open" } });
    if (existing) throw new BadRequestException("You already have an open cashier shift");

    const shift = await this.db.client.cashierShift.create({
      data: { userId, openingFloatPaise: dto.openingFloatPaise ?? 0 } as any,
    });
    await this.activityLog.record({ action: "open", entityType: "cashier_shift", entityId: shift.id, after: shift });
    return shift;
  }

  /** "Expected cash" is derived, never stored mid-shift — opening float + cash Payment/BillPayment rows recorded by this user since the shift opened. */
  async computeExpectedCashPaise(shift: { userId: string; openedAt: Date; openingFloatPaise: number }) {
    const [paymentAgg, billPaymentAgg] = await Promise.all([
      this.db.client.payment.aggregate({
        where: { method: "cash", recordedByUserId: shift.userId, createdAt: { gte: shift.openedAt } },
        _sum: { amountPaise: true },
      }),
      this.db.client.billPayment.aggregate({
        where: { method: "cash", recordedByUserId: shift.userId, createdAt: { gte: shift.openedAt } },
        _sum: { amountPaise: true },
      }),
    ]);
    return (
      shift.openingFloatPaise + (paymentAgg._sum.amountPaise ?? 0) + (billPaymentAgg._sum.amountPaise ?? 0)
    );
  }

  /** Posts the counted-vs-expected variance as a GL entry against Cash Short/Over. */
  async close(id: string, dto: CloseCashierShiftDto) {
    const shift = await this.findOne(id);
    if (shift.status !== "open") throw new BadRequestException("Shift already closed");

    const expectedCashPaise = await this.computeExpectedCashPaise(shift);
    const variance = dto.countedCashPaise - expectedCashPaise;
    const businessDate = await this.businessDay.getCurrentDate();

    const closed = await this.db.transaction(async (tx) => {
      const updated = await tx.cashierShift.update({
        where: { id },
        data: { status: "closed", closedAt: new Date(), countedCashPaise: dto.countedCashPaise },
      });

      if (variance !== 0) {
        await this.journal.post(tx, shift.hotelId, {
          businessDate,
          description: `Cashier shift variance (expected ${expectedCashPaise}, counted ${dto.countedCashPaise})`,
          sourceType: "cashier_close",
          sourceId: id,
          lines: [
            signedLine(ACCOUNT_CODES.CASH, variance, "debit"),
            signedLine(ACCOUNT_CODES.CASH_SHORT_OVER, variance, "credit"),
          ],
        });
      }

      await this.activityLog.recordTx(tx, shift.hotelId, {
        action: "close",
        entityType: "cashier_shift",
        entityId: id,
        before: { status: "open" },
        after: { status: "closed", expectedCashPaise, countedCashPaise: dto.countedCashPaise, variance },
      });
      return updated;
    });

    return { ...closed, expectedCashPaise, variance };
  }
}
