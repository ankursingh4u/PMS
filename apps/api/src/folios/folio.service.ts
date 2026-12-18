import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { splitGst } from "@hotel-suite/shared";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { InvoiceService } from "../invoices/invoice.service";
import {
  JournalService,
  BusinessDayService,
  ACCOUNT_CODES,
  cashOrBankAccount,
  revenueAccountForCategory,
  signedLine,
} from "../accounting";
import { AddFolioLineDto } from "./dto/add-folio-line.dto";
import { VoidLineDto } from "./dto/void-line.dto";
import { AddPaymentDto } from "./dto/add-payment.dto";
import { AddRefundDto } from "./dto/add-refund.dto";

@Injectable()
export class FolioService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly invoices: InvoiceService,
    private readonly journal: JournalService,
    private readonly businessDay: BusinessDayService
  ) {}

  /** charges net of discounts/reversals, paid, refunded — never a cached number, always summed fresh. */
  async getFolioBalance(folioId: string) {
    const [lineAgg, paymentAgg, refundAgg] = await Promise.all([
      this.db.client.folioLine.aggregate({ where: { folioId }, _sum: { grossAmount: true } }),
      this.db.client.payment.aggregate({ where: { folioId }, _sum: { amountPaise: true } }),
      this.db.client.refund.aggregate({ where: { folioId }, _sum: { amountPaise: true } }),
    ]);
    const charges = lineAgg._sum.grossAmount ?? 0;
    const paid = paymentAgg._sum.amountPaise ?? 0;
    const refunded = refundAgg._sum.amountPaise ?? 0;
    return { charges, paid, refunded, balance: charges - paid + refunded };
  }

  async getFolio(id: string) {
    const folio = await this.db.client.folio.findUnique({
      where: { id },
      include: {
        guest: true,
        reservation: { include: { room: true, roomType: true } },
        lines: { orderBy: { createdAt: "asc" }, include: { reasonCode: true } },
        payments: { orderBy: { createdAt: "asc" } },
        refunds: { orderBy: { createdAt: "asc" } },
        invoices: true,
      },
    });
    if (!folio) throw new NotFoundException("Folio not found");
    const balance = await this.getFolioBalance(id);
    return { ...folio, ...balance };
  }

  private async requireOpenFolio(folioId: string) {
    const folio = await this.db.client.folio.findUnique({ where: { id: folioId } });
    if (!folio) throw new NotFoundException("Folio not found");
    if (folio.status === "closed") throw new BadRequestException("Folio is closed");
    return folio;
  }

  async addLine(folioId: string, dto: AddFolioLineDto, userId: string) {
    const folio = await this.requireOpenFolio(folioId);

    let ratePercent = 0;
    if (dto.taxRateId) {
      // Tenant-scoped read is what actually enforces "this tax rate belongs to this hotel".
      const taxRate = await this.db.client.taxRate.findUnique({ where: { id: dto.taxRateId } });
      if (!taxRate) throw new NotFoundException("Tax rate not found");
      ratePercent = Number(taxRate.ratePercent);
    }

    const signedAmount = dto.lineType === "discount" ? -Math.abs(dto.amountPaise) : Math.abs(dto.amountPaise);
    const split = splitGst(signedAmount, ratePercent, false);
    const businessDate = await this.businessDay.getCurrentDate();

    const line = await this.db.transaction(async (tx) => {
      const created = await tx.folioLine.create({
        data: {
          hotelId: folio.hotelId,
          folioId,
          lineType: dto.lineType,
          chargeCategory: dto.chargeCategory,
          description: dto.description,
          taxableAmount: split.taxableAmount,
          taxRatePercent: ratePercent || null,
          cgstAmount: split.cgst,
          sgstAmount: split.sgst,
          igstAmount: split.igst,
          grossAmount: split.total,
          reasonCodeId: dto.reasonCodeId,
          reasonNote: dto.reasonNote,
          postedByUserId: userId,
        },
      });

      await this.journal.post(tx, folio.hotelId, {
        businessDate,
        description: dto.description,
        sourceType: "folio_line",
        sourceId: created.id,
        lines: [
          signedLine(ACCOUNT_CODES.ACCOUNTS_RECEIVABLE, split.total, "debit"),
          signedLine(revenueAccountForCategory(dto.chargeCategory), split.taxableAmount, "credit"),
          signedLine(ACCOUNT_CODES.GST_OUTPUT_CGST, split.cgst, "credit"),
          signedLine(ACCOUNT_CODES.GST_OUTPUT_SGST, split.sgst, "credit"),
          signedLine(ACCOUNT_CODES.GST_OUTPUT_IGST, split.igst, "credit"),
        ],
      });

      await this.activityLog.recordTx(tx, folio.hotelId, {
        action: "create",
        entityType: "folio_line",
        entityId: created.id,
        after: created,
      });
      return created;
    });

    return line;
  }

  async voidLine(folioId: string, lineId: string, dto: VoidLineDto, userId: string) {
    const businessDate = await this.businessDay.getCurrentDate();
    return this.db.transaction(async (tx) => {
      const folioRows = await tx.$queryRaw<any[]>`SELECT * FROM folio WHERE id = ${folioId} FOR UPDATE`;
      const folioRow = folioRows[0];
      if (!folioRow) throw new NotFoundException("Folio not found");
      if (folioRow.status === "closed") {
        throw new BadRequestException("Folio is closed; issue a credit note instead");
      }

      const line = await tx.folioLine.findUnique({ where: { id: lineId } });
      if (!line || line.folioId !== folioId) throw new NotFoundException("Folio line not found");
      if (line.lineType === "reversal") throw new BadRequestException("Cannot reverse a reversal");

      let reversal;
      try {
        reversal = await tx.folioLine.create({
          data: {
            hotelId: folioRow.hotel_id,
            folioId,
            lineType: "reversal",
            chargeCategory: line.chargeCategory,
            description: `VOID: ${line.description}`,
            taxableAmount: -line.taxableAmount,
            taxRatePercent: line.taxRatePercent,
            cgstAmount: -line.cgstAmount,
            sgstAmount: -line.sgstAmount,
            igstAmount: -line.igstAmount,
            grossAmount: -line.grossAmount,
            reasonCodeId: dto.reasonCodeId,
            reasonNote: dto.reasonNote,
            reversalOfId: line.id,
            postedByUserId: userId,
          },
        });
      } catch (e: any) {
        if (e.code === "P2002") throw new ConflictException("This line has already been voided");
        throw e;
      }

      await this.journal.post(tx, folioRow.hotel_id, {
        businessDate,
        description: `VOID: ${line.description}`,
        sourceType: "folio_line",
        sourceId: reversal.id,
        lines: [
          signedLine(ACCOUNT_CODES.ACCOUNTS_RECEIVABLE, -line.grossAmount, "debit"),
          signedLine(revenueAccountForCategory(line.chargeCategory), -line.taxableAmount, "credit"),
          signedLine(ACCOUNT_CODES.GST_OUTPUT_CGST, -line.cgstAmount, "credit"),
          signedLine(ACCOUNT_CODES.GST_OUTPUT_SGST, -line.sgstAmount, "credit"),
          signedLine(ACCOUNT_CODES.GST_OUTPUT_IGST, -line.igstAmount, "credit"),
        ],
      });

      await this.activityLog.recordTx(tx, folioRow.hotel_id, {
        action: "void",
        entityType: "folio_line",
        entityId: lineId,
        before: line,
        after: reversal,
        reason: dto.reasonNote,
      });
      return reversal;
    });
  }

  async addPayment(folioId: string, dto: AddPaymentDto, userId: string) {
    const folio = await this.requireOpenFolio(folioId);
    const businessDate = await this.businessDay.getCurrentDate();

    const payment = await this.db.transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          hotelId: folio.hotelId,
          folioId,
          amountPaise: dto.amountPaise,
          method: dto.method,
          reference: dto.reference,
          recordedByUserId: userId,
        },
      });

      await this.journal.post(tx, folio.hotelId, {
        businessDate,
        description: `Payment (${dto.method})`,
        sourceType: "payment",
        sourceId: created.id,
        lines: [
          { accountCode: cashOrBankAccount(dto.method), debitPaise: dto.amountPaise },
          { accountCode: ACCOUNT_CODES.ACCOUNTS_RECEIVABLE, creditPaise: dto.amountPaise },
        ],
      });

      await this.activityLog.recordTx(tx, folio.hotelId, {
        action: "create",
        entityType: "payment",
        entityId: created.id,
        after: created,
      });
      return created;
    });

    return payment;
  }

  async addRefund(folioId: string, dto: AddRefundDto, userId: string) {
    const folio = await this.requireOpenFolio(folioId);
    let refundMethod: string = "cash";
    if (dto.paymentId) {
      const payment = await this.db.client.payment.findUnique({ where: { id: dto.paymentId } });
      if (!payment || payment.folioId !== folioId) throw new NotFoundException("Payment not found");
      refundMethod = payment.method;
    }
    const businessDate = await this.businessDay.getCurrentDate();

    const refund = await this.db.transaction(async (tx) => {
      const created = await tx.refund.create({
        data: {
          hotelId: folio.hotelId,
          folioId,
          paymentId: dto.paymentId,
          amountPaise: dto.amountPaise,
          reasonCodeId: dto.reasonCodeId,
          reasonNote: dto.reasonNote,
          recordedByUserId: userId,
        },
      });

      await this.journal.post(tx, folio.hotelId, {
        businessDate,
        description: `Refund: ${dto.reasonNote}`,
        sourceType: "refund",
        sourceId: created.id,
        lines: [
          { accountCode: ACCOUNT_CODES.ACCOUNTS_RECEIVABLE, debitPaise: dto.amountPaise },
          { accountCode: cashOrBankAccount(refundMethod), creditPaise: dto.amountPaise },
        ],
      });

      await this.activityLog.recordTx(tx, folio.hotelId, {
        action: "create",
        entityType: "refund",
        entityId: created.id,
        after: created,
        reason: dto.reasonNote,
      });
      return created;
    });

    return refund;
  }

  /** Idempotent per night (ReservationNight.postedFolioLineId guards re-posting). */
  async postNightlyCharges(reservationId: string, upToDate: Date, userId: string) {
    return this.db.transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: { nights: true, folio: true },
      });
      if (!reservation) throw new NotFoundException("Reservation not found");
      if (!reservation.folio) throw new BadRequestException("Reservation has no folio");
      if (reservation.folio.status === "closed") throw new BadRequestException("Folio already closed");

      const due = reservation.nights.filter(
        (n) => n.postedFolioLineId == null && n.stayDate < upToDate
      );
      const posted = [];
      for (const night of due) {
        const ratePercent = night.taxRatePercentSnapshot ? Number(night.taxRatePercentSnapshot) : 0;
        const split = splitGst(night.ratePaise, ratePercent, false);

        const line = await tx.folioLine.create({
          data: {
            hotelId: reservation.hotelId,
            folioId: reservation.folio.id,
            lineType: "charge",
            chargeCategory: "room",
            description: `Room charge — ${night.stayDate.toISOString().slice(0, 10)}`,
            taxableAmount: split.taxableAmount,
            taxRatePercent: ratePercent || null,
            cgstAmount: split.cgst,
            sgstAmount: split.sgst,
            igstAmount: split.igst,
            grossAmount: split.total,
            postedByUserId: userId,
          },
        });
        await tx.reservationNight.update({
          where: { id: night.id },
          data: { postedFolioLineId: line.id },
        });

        // Dated to the night itself, not "today" — several back-charged
        // nights can post in one call, and each keeps its own business day's
        // books balanced.
        await this.journal.post(tx, reservation.hotelId, {
          businessDate: night.stayDate,
          description: line.description,
          sourceType: "folio_line",
          sourceId: line.id,
          lines: [
            signedLine(ACCOUNT_CODES.ACCOUNTS_RECEIVABLE, split.total, "debit"),
            signedLine(ACCOUNT_CODES.ROOM_REVENUE, split.taxableAmount, "credit"),
            signedLine(ACCOUNT_CODES.GST_OUTPUT_CGST, split.cgst, "credit"),
            signedLine(ACCOUNT_CODES.GST_OUTPUT_SGST, split.sgst, "credit"),
            signedLine(ACCOUNT_CODES.GST_OUTPUT_IGST, split.igst, "credit"),
          ],
        });

        posted.push(line);
      }

      if (posted.length) {
        await this.activityLog.recordTx(tx, reservation.hotelId, {
          action: "post_nightly_charges",
          entityType: "folio",
          entityId: reservation.folio.id,
          after: { postedCount: posted.length },
        });
      }
      return posted;
    });
  }

  /** Posts remaining room charges, issues the GST invoice, and checks the guest out. */
  async checkout(folioId: string, userId: string) {
    const folio = await this.db.client.folio.findUnique({
      where: { id: folioId },
      include: { reservation: true },
    });
    if (!folio) throw new NotFoundException("Folio not found");
    if (folio.status === "closed") throw new BadRequestException("Folio already checked out");
    if (!folio.reservationId || !folio.reservation) {
      throw new BadRequestException("Folio has no associated reservation");
    }
    if (folio.reservation.status !== "checked_in") {
      throw new BadRequestException(`Cannot check out a ${folio.reservation.status} reservation`);
    }

    await this.postNightlyCharges(folio.reservationId, folio.reservation.checkOut, userId);
    const invoice = await this.invoices.issueInvoice(folioId, userId);

    await this.db.transaction(async (tx) => {
      await tx.reservation.update({
        where: { id: folio.reservationId! },
        data: { status: "checked_out" },
      });
      if (folio.reservation!.roomId) {
        await tx.room.update({
          where: { id: folio.reservation!.roomId! },
          data: { housekeepingStatus: "vacant_dirty" },
        });
      }
      await this.activityLog.recordTx(tx, folio.hotelId, {
        action: "check_out",
        entityType: "reservation",
        entityId: folio.reservationId!,
        before: { status: "checked_in" },
        after: { status: "checked_out" },
      });
    });

    return invoice;
  }
}
