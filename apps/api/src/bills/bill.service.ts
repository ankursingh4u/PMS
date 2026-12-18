import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { splitGst } from "@hotel-suite/shared";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { JournalService, BusinessDayService, ACCOUNT_CODES, cashOrBankAccount } from "../accounting";
import type { JournalLineInput } from "../accounting";
import { SettleBillDto } from "./dto/settle-bill.dto";

function scalePaise(amount: number, ratio: number) {
  return Math.round(amount * ratio);
}

@Injectable()
export class BillService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly journal: JournalService,
    private readonly businessDay: BusinessDayService
  ) {}

  async findOne(id: string) {
    const bill = await this.db.client.bill.findUnique({
      where: { id },
      include: { payments: { orderBy: { createdAt: "asc" } }, order: { include: { outlet: true, table: true } } },
    });
    if (!bill) throw new NotFoundException("Bill not found");
    return bill;
  }

  /** For the check-out screen's "pending POS bills" warning — not a hard gate, just a heads-up. */
  listByReservation(reservationId: string) {
    return this.db.client.bill.findMany({
      where: { order: { reservationId } },
      include: { order: { include: { outlet: true, table: true } } },
      orderBy: { createdAt: "asc" },
    });
  }

  /** Idempotent: a retried "generate" for an order that already has a bill just returns it. */
  async generate(orderId: string) {
    const existing = await this.db.client.bill.findUnique({ where: { orderId } });
    if (existing) return this.findOne(existing.id);

    const order = await this.db.client.order.findUnique({
      where: { id: orderId },
      include: {
        outlet: true,
        items: { include: { menuItem: true, modifiers: true } },
      },
    });
    if (!order) throw new NotFoundException("Order not found");
    if (order.status === "cancelled") throw new BadRequestException("Cannot bill a cancelled order");
    const billableItems = order.items.filter((i) => i.status !== "cancelled");
    if (!billableItems.length) throw new BadRequestException("Order has no billable items");

    // Group by effective tax rate (item override, falling back to the outlet's default).
    const groups = new Map<string | null, number>();
    for (const item of billableItems) {
      const taxRateId = item.menuItem.taxRateId ?? order.outlet.taxRateId ?? null;
      const modifierTotal = item.modifiers.reduce((s, m) => s + m.priceDeltaPaiseSnapshot, 0);
      const lineTotal = (item.pricePaiseSnapshot + modifierTotal) * item.quantity;
      groups.set(taxRateId, (groups.get(taxRateId) ?? 0) + lineTotal);
    }

    const totals = { taxable: 0, cgst: 0, sgst: 0, igst: 0, gross: 0 };
    for (const [taxRateId, amount] of groups) {
      const ratePercent = taxRateId
        ? Number((await this.db.client.taxRate.findUnique({ where: { id: taxRateId } }))?.ratePercent ?? 0)
        : 0;
      const split = splitGst(amount, ratePercent, false);
      totals.taxable += split.taxableAmount;
      totals.cgst += split.cgst;
      totals.sgst += split.sgst;
      totals.igst += split.igst;
      totals.gross += split.total;
    }

    const bill = await this.db.transaction(async (tx) => {
      const seqRows = await tx.$queryRaw<{ last_seq: number }[]>`
        INSERT INTO bill_sequence (id, hotel_id, outlet_id, last_seq)
        VALUES (gen_random_uuid(), ${order.hotelId}, ${order.outletId}, 1)
        ON CONFLICT (hotel_id, outlet_id)
        DO UPDATE SET last_seq = bill_sequence.last_seq + 1
        RETURNING last_seq
      `;
      const billNumber = String(seqRows[0].last_seq).padStart(5, "0");

      const created = await tx.bill.create({
        data: {
          hotelId: order.hotelId,
          outletId: order.outletId,
          orderId,
          billNumber,
          taxableAmount: totals.taxable,
          cgstAmount: totals.cgst,
          sgstAmount: totals.sgst,
          igstAmount: totals.igst,
          totalAmount: totals.gross,
        },
      });

      await this.activityLog.recordTx(tx, order.hotelId, {
        action: "generate",
        entityType: "bill",
        entityId: created.id,
        after: created,
      });
      return created;
    });

    return this.findOne(bill.id);
  }

  /**
   * Settles with split payments (cash + card + one room_charge line, all in
   * the same call). If any payment is room_charge, posts exactly one
   * FolioLine to the order's reservation's folio, guarded by
   * Bill.postedFolioLineId — identical idempotency shape to Phase 2's
   * postNightlyCharges.
   */
  async settle(billId: string, dto: SettleBillDto, userId: string) {
    const businessDate = await this.businessDay.getCurrentDate();
    return this.db.transaction(async (tx) => {
      const billRows = await tx.$queryRaw<any[]>`SELECT * FROM bill WHERE id = ${billId} FOR UPDATE`;
      const billRow = billRows[0];
      if (!billRow) throw new NotFoundException("Bill not found");
      if (billRow.status !== "open") throw new BadRequestException(`Bill is ${billRow.status}`);

      const sum = dto.payments.reduce((s, p) => s + p.amountPaise, 0);
      if (sum !== billRow.total_amount) {
        throw new BadRequestException(
          `Payments must total ${billRow.total_amount} paise (bill total); got ${sum}`
        );
      }

      const roomChargeAmount = dto.payments
        .filter((p) => p.method === "room_charge")
        .reduce((s, p) => s + p.amountPaise, 0);

      let postedFolioLineId: string | null = billRow.posted_folio_line_id;
      if (roomChargeAmount > 0 && !postedFolioLineId) {
        const order = await tx.order.findUnique({ where: { id: billRow.order_id } });
        if (!order?.reservationId) {
          throw new BadRequestException("This order has no linked room reservation to charge");
        }
        const folio = await tx.folio.findUnique({ where: { reservationId: order.reservationId } });
        if (!folio) throw new BadRequestException("No folio found for this reservation");
        if (folio.status === "closed") throw new BadRequestException("That stay's folio is already closed");

        const ratio = roomChargeAmount / billRow.total_amount;
        const taxableAmount = scalePaise(billRow.taxable_amount, ratio);
        const cgstAmount = scalePaise(billRow.cgst_amount, ratio);
        const sgstAmount = scalePaise(billRow.sgst_amount, ratio);
        const igstAmount = scalePaise(billRow.igst_amount, ratio);

        const line = await tx.folioLine.create({
          data: {
            hotelId: billRow.hotel_id,
            folioId: folio.id,
            lineType: "charge",
            chargeCategory: "restaurant",
            description: `Restaurant bill ${billRow.bill_number}`,
            taxableAmount,
            cgstAmount,
            sgstAmount,
            igstAmount,
            grossAmount: taxableAmount + cgstAmount + sgstAmount + igstAmount,
            postedByUserId: userId,
          },
        });
        postedFolioLineId = line.id;
      }

      for (const payment of dto.payments) {
        await tx.billPayment.create({
          data: {
            hotelId: billRow.hotel_id,
            billId,
            method: payment.method,
            amountPaise: payment.amountPaise,
            recordedByUserId: userId,
          },
        });
      }

      const after = await tx.bill.update({
        where: { id: billId },
        data: { status: "settled", settledAt: new Date(), postedFolioLineId: postedFolioLineId ?? undefined },
      });

      // One journal entry for the whole settle action: a debit per payment
      // method (room_charge debits AR — the same account the posted
      // FolioLine above already debits, so settling never double-posts
      // revenue), credited to F&B Revenue + GST at the bill's full totals.
      const debitLines: JournalLineInput[] = dto.payments.map((p) => ({
        accountCode: p.method === "room_charge" ? ACCOUNT_CODES.ACCOUNTS_RECEIVABLE : cashOrBankAccount(p.method),
        debitPaise: p.amountPaise,
      }));
      await this.journal.post(tx, billRow.hotel_id, {
        businessDate,
        description: `Bill ${billRow.bill_number} settled`,
        sourceType: "bill_settle",
        sourceId: billId,
        lines: [
          ...debitLines,
          { accountCode: ACCOUNT_CODES.FB_REVENUE, creditPaise: billRow.taxable_amount },
          { accountCode: ACCOUNT_CODES.GST_OUTPUT_CGST, creditPaise: billRow.cgst_amount },
          { accountCode: ACCOUNT_CODES.GST_OUTPUT_SGST, creditPaise: billRow.sgst_amount },
          { accountCode: ACCOUNT_CODES.GST_OUTPUT_IGST, creditPaise: billRow.igst_amount },
        ],
      });

      // Receipt print job, routed via the outlet's "other" station if configured — best-effort, skipped if unrouted.
      const route = await tx.printerRoute.findUnique({
        where: { outletId_station: { outletId: billRow.outlet_id, station: "other" } },
      });
      if (route) {
        const payload = `Receipt — Bill ${billRow.bill_number}\nTotal: ${(billRow.total_amount / 100).toFixed(2)}`;
        await tx.printJob.create({
          data: { hotelId: billRow.hotel_id, billId, printerId: route.printerId, payload },
        });
      }

      await this.activityLog.recordTx(tx, billRow.hotel_id, {
        action: "settle",
        entityType: "bill",
        entityId: billId,
        after,
      });

      return after;
    }, { timeout: 15000 }).then((bill) => this.findOne(bill.id));
  }
}
