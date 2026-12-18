import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { financialYearLabel } from "@hotel-suite/shared";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";

@Injectable()
export class InvoiceService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  async findOne(id: string) {
    const invoice = await this.db.client.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException("Invoice not found");
    return invoice;
  }

  async getInvoiceWithDetails(id: string) {
    const invoice = await this.db.client.invoice.findUnique({
      where: { id },
      include: {
        hotel: true,
        folio: { include: { lines: { orderBy: { createdAt: "asc" } } } },
      },
    });
    if (!invoice) throw new NotFoundException("Invoice not found");
    return invoice;
  }

  /**
   * Locks the folio row first (serializes against a concurrent voidLine on
   * the same folio), confirms the balance is exactly zero, atomically
   * increments this hotel's invoice sequence for the current financial year,
   * creates the Invoice, and closes the folio — all in one transaction, so a
   * crash mid-issue can never burn a sequence number with no invoice created
   * (a gap in a GST-compliant series is a compliance problem, not just a bug).
   */
  async issueInvoice(folioId: string, userId: string) {
    return this.db.transaction(async (tx) => {
      const folioRows = await tx.$queryRaw<any[]>`SELECT * FROM folio WHERE id = ${folioId} FOR UPDATE`;
      const folioRow = folioRows[0];
      if (!folioRow) throw new NotFoundException("Folio not found");
      if (folioRow.status === "closed") {
        throw new ConflictException("Folio has already been invoiced");
      }

      const lines = await tx.folioLine.findMany({ where: { folioId } });
      const [paymentAgg, refundAgg] = await Promise.all([
        tx.payment.aggregate({ where: { folioId }, _sum: { amountPaise: true } }),
        tx.refund.aggregate({ where: { folioId }, _sum: { amountPaise: true } }),
      ]);
      const totals = lines.reduce(
        (acc, l) => ({
          taxable: acc.taxable + l.taxableAmount,
          cgst: acc.cgst + l.cgstAmount,
          sgst: acc.sgst + l.sgstAmount,
          igst: acc.igst + l.igstAmount,
          gross: acc.gross + l.grossAmount,
        }),
        { taxable: 0, cgst: 0, sgst: 0, igst: 0, gross: 0 }
      );
      const balance =
        totals.gross - (paymentAgg._sum.amountPaise ?? 0) + (refundAgg._sum.amountPaise ?? 0);
      if (balance !== 0) {
        throw new BadRequestException(
          `Folio balance is ${balance} paise; it must be zero before issuing an invoice`
        );
      }

      const hotel = await tx.hotel.findUniqueOrThrow({ where: { id: folioRow.hotel_id } });
      if (!hotel.gstin || !hotel.stateCode) {
        throw new BadRequestException(
          "Set the hotel's GSTIN and state code in settings before issuing invoices"
        );
      }
      const guest = await tx.guest.findUniqueOrThrow({ where: { id: folioRow.guest_id } });
      const fy = financialYearLabel(new Date());

      const seqRows = await tx.$queryRaw<{ last_seq: number }[]>`
        INSERT INTO invoice_sequence (id, hotel_id, kind, financial_year, last_seq)
        VALUES (gen_random_uuid(), ${hotel.id}, 'invoice', ${fy}, 1)
        ON CONFLICT (hotel_id, kind, financial_year)
        DO UPDATE SET last_seq = invoice_sequence.last_seq + 1
        RETURNING last_seq
      `;
      const seq = seqRows[0].last_seq;
      const prefix = hotel.invoicePrefix ?? hotel.subdomain.toUpperCase();
      const invoiceNumber = `${prefix}/${fy}/${String(seq).padStart(5, "0")}`;

      const invoice = await tx.invoice.create({
        data: {
          hotelId: hotel.id,
          folioId,
          invoiceNumber,
          financialYear: fy,
          sequenceNo: seq,
          guestName: guest.name,
          placeOfSupply: hotel.stateCode,
          taxableAmount: totals.taxable,
          cgstAmount: totals.cgst,
          sgstAmount: totals.sgst,
          igstAmount: totals.igst,
          totalAmount: totals.gross,
          createdByUserId: userId,
        },
      });

      await tx.folio.update({ where: { id: folioId }, data: { status: "closed", closedAt: new Date() } });

      await this.activityLog.recordTx(tx, hotel.id, {
        action: "issue",
        entityType: "invoice",
        entityId: invoice.id,
        after: invoice,
      });

      return invoice;
    });
  }
}
