import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { JournalService, BusinessDayService, ACCOUNT_CODES, cashOrBankAccount } from "../accounting";
import { CreateVendorPaymentDto } from "./dto/create-vendor-payment.dto";

@Injectable()
export class VendorPaymentService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly journal: JournalService,
    private readonly businessDay: BusinessDayService
  ) {}

  /** Posts Dr Accounts Payable / Cr Cash or Bank, and flips the bill to `paid` once its payments sum to its amount. */
  async create(dto: CreateVendorPaymentDto, userId: string) {
    const bill = await this.db.client.vendorBill.findUnique({ where: { id: dto.vendorBillId } });
    if (!bill) throw new NotFoundException("Vendor bill not found");
    if (bill.status === "paid") throw new BadRequestException("Bill is already paid");

    const businessDate = await this.businessDay.getCurrentDate();

    const payment = await this.db.transaction(async (tx) => {
      const created = await tx.vendorPayment.create({
        data: {
          hotelId: bill.hotelId,
          vendorBillId: dto.vendorBillId,
          amountPaise: dto.amountPaise,
          method: dto.method,
          recordedByUserId: userId,
        },
      });

      await this.journal.post(tx, bill.hotelId, {
        businessDate,
        description: "Vendor payment",
        sourceType: "vendor_payment",
        sourceId: created.id,
        lines: [
          { accountCode: ACCOUNT_CODES.ACCOUNTS_PAYABLE, debitPaise: dto.amountPaise },
          { accountCode: cashOrBankAccount(dto.method), creditPaise: dto.amountPaise },
        ],
      });

      const paidAgg = await tx.vendorPayment.aggregate({
        where: { vendorBillId: dto.vendorBillId },
        _sum: { amountPaise: true },
      });
      const totalPaid = paidAgg._sum.amountPaise ?? 0;
      if (totalPaid >= bill.amountPaise) {
        await tx.vendorBill.update({ where: { id: dto.vendorBillId }, data: { status: "paid" } });
      }

      await this.activityLog.recordTx(tx, bill.hotelId, {
        action: "create",
        entityType: "vendor_payment",
        entityId: created.id,
        after: created,
      });
      return created;
    });

    return payment;
  }

  list(vendorBillId?: string) {
    return this.db.client.vendorPayment.findMany({
      where: vendorBillId ? { vendorBillId } : undefined,
      orderBy: { paidAt: "desc" },
    });
  }
}
