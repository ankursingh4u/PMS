import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@hotel-suite/db";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { JournalService, BusinessDayService } from "../accounting";
import { StockLedgerService } from "../stock/stock-ledger.service";
import { ACCOUNT_CODES } from "../accounting/account-codes";
import { ReceiveGoodsLineDto } from "./dto/receive-goods.dto";
import { CreateDirectReceiptDto } from "./dto/create-direct-receipt.dto";

export interface PostReceiptInput {
  vendorId: string;
  storeId: string;
  purchaseOrderId?: string;
  lines: (ReceiveGoodsLineDto & { purchaseOrderLineId?: string })[];
}

@Injectable()
export class GoodsReceiptService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly journal: JournalService,
    private readonly businessDay: BusinessDayService,
    private readonly stockLedger: StockLedgerService
  ) {}

  async findOne(id: string) {
    const receipt = await this.db.client.goodsReceipt.findUnique({
      where: { id },
      include: { vendor: true, store: true, lines: { include: { item: true } }, vendorBill: true },
    });
    if (!receipt) throw new NotFoundException("Goods receipt not found");
    return receipt;
  }

  /** A direct purchase with no linked PurchaseOrder — same posting logic, just purchaseOrderId left unset. */
  async createDirect(dto: CreateDirectReceiptDto, userId: string) {
    const vendor = await this.db.client.vendor.findUnique({ where: { id: dto.vendorId } });
    if (!vendor) throw new NotFoundException("Vendor not found");
    const store = await this.db.client.store.findUnique({ where: { id: dto.storeId } });
    if (!store) throw new NotFoundException("Store not found");

    const businessDate = await this.businessDay.getCurrentDate();
    const receipt = await this.db.transaction(async (tx) => {
      return this.postReceipt(tx, vendor.hotelId, businessDate, dto, userId);
    });
    return this.findOne(receipt.id);
  }

  /**
   * Posts one GoodsReceipt (+ lines), one StockLedgerEntry per line
   * (entryType: receipt), the linked VendorBill, and the GL entry (Dr
   * Inventory Asset, Cr Accounts Payable) — all inside the transaction the
   * caller is already running (PurchaseOrderService.receive wraps this with
   * its own PurchaseOrderLine.receivedQuantity updates in the same tx).
   */
  async postReceipt(
    tx: Prisma.TransactionClient,
    hotelId: string,
    businessDate: Date,
    input: PostReceiptInput,
    userId: string
  ) {
    const receipt = await tx.goodsReceipt.create({
      data: {
        hotelId,
        purchaseOrderId: input.purchaseOrderId,
        vendorId: input.vendorId,
        storeId: input.storeId,
        receivedByUserId: userId,
      },
    });

    await tx.goodsReceiptLine.createMany({
      data: input.lines.map((l) => ({
        hotelId,
        goodsReceiptId: receipt.id,
        purchaseOrderLineId: l.purchaseOrderLineId,
        itemId: l.itemId,
        quantity: l.quantity,
        pricePaise: l.pricePaise,
      })),
    });

    await this.stockLedger.postMany(
      tx,
      hotelId,
      input.lines.map((l) => ({
        storeId: input.storeId,
        itemId: l.itemId,
        entryType: "receipt" as const,
        quantity: l.quantity,
        referenceType: "goods_receipt",
        referenceId: receipt.id,
      }))
    );

    const totalAmountPaise = input.lines.reduce((sum, l) => sum + l.pricePaise * l.quantity, 0);

    const vendorBill = await tx.vendorBill.create({
      data: {
        hotelId,
        vendorId: input.vendorId,
        goodsReceiptId: receipt.id,
        amountPaise: Math.round(totalAmountPaise),
        status: "open",
      },
    });

    await this.journal.post(tx, hotelId, {
      businessDate,
      description: `Goods receipt from vendor`,
      sourceType: "goods_receipt",
      sourceId: receipt.id,
      lines: [
        { accountCode: ACCOUNT_CODES.INVENTORY_ASSET, debitPaise: Math.round(totalAmountPaise) },
        { accountCode: ACCOUNT_CODES.ACCOUNTS_PAYABLE, creditPaise: Math.round(totalAmountPaise) },
      ],
    });

    await this.activityLog.recordTx(tx, hotelId, {
      action: "receive",
      entityType: "goods_receipt",
      entityId: receipt.id,
      after: { vendorBillId: vendorBill.id, totalAmountPaise },
    });

    return receipt;
  }
}
