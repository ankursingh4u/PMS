import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { BusinessDayService } from "../accounting";
import { GoodsReceiptService } from "./goods-receipt.service";
import { CreatePurchaseOrderDto } from "./dto/create-purchase-order.dto";
import { ReceiveGoodsDto } from "./dto/receive-goods.dto";

const INCLUDE = {
  vendor: true,
  store: true,
  lines: { include: { item: true } },
  goodsReceipts: { include: { lines: true } },
};

@Injectable()
export class PurchaseOrderService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly businessDay: BusinessDayService,
    private readonly goodsReceipts: GoodsReceiptService
  ) {}

  list() {
    return this.db.client.purchaseOrder.findMany({ include: INCLUDE, orderBy: { orderedAt: "desc" } });
  }

  async findOne(id: string) {
    const po = await this.db.client.purchaseOrder.findUnique({ where: { id }, include: INCLUDE });
    if (!po) throw new NotFoundException("Purchase order not found");
    return po;
  }

  async create(dto: CreatePurchaseOrderDto) {
    const vendor = await this.db.client.vendor.findUnique({ where: { id: dto.vendorId } });
    if (!vendor) throw new NotFoundException("Vendor not found");
    const store = await this.db.client.store.findUnique({ where: { id: dto.storeId } });
    if (!store) throw new NotFoundException("Store not found");
    for (const line of dto.lines) {
      // Tenant-scoped read is what actually enforces "this item belongs to this hotel".
      const item = await this.db.client.item.findUnique({ where: { id: line.itemId } });
      if (!item) throw new NotFoundException(`Item ${line.itemId} not found`);
    }

    const po = await this.db.transaction(async (tx) => {
      const created = await tx.purchaseOrder.create({
        data: { hotelId: vendor.hotelId, vendorId: dto.vendorId, storeId: dto.storeId, status: "draft" },
      });
      await tx.purchaseOrderLine.createMany({
        data: dto.lines.map((l) => ({
          hotelId: vendor.hotelId,
          purchaseOrderId: created.id,
          itemId: l.itemId,
          quantity: l.quantity,
          expectedPricePaise: l.expectedPricePaise,
        })),
      });
      await this.activityLog.recordTx(tx, vendor.hotelId, {
        action: "create",
        entityType: "purchase_order",
        entityId: created.id,
        after: created,
      });
      return created;
    });

    return this.findOne(po.id);
  }

  async send(id: string) {
    const po = await this.findOne(id);
    if (po.status !== "draft") throw new BadRequestException(`Cannot send a ${po.status} purchase order`);
    await this.db.client.purchaseOrder.update({ where: { id }, data: { status: "sent" } });
    await this.activityLog.record({
      action: "send",
      entityType: "purchase_order",
      entityId: id,
      before: { status: "draft" },
      after: { status: "sent" },
    });
    return this.findOne(id);
  }

  /** Posts a GoodsReceipt against this PO and updates each line's receivedQuantity — a PO is fully `received` once every line is covered. Partial receipts are expected and safe to repeat. */
  async receive(id: string, dto: ReceiveGoodsDto, userId: string) {
    const po = await this.findOne(id);
    if (po.status === "cancelled") {
      throw new BadRequestException("Cannot receive against a cancelled purchase order");
    }
    for (const line of dto.lines) {
      if (!po.lines.some((l) => l.itemId === line.itemId)) {
        throw new BadRequestException(`Item ${line.itemId} is not on this purchase order`);
      }
    }

    const businessDate = await this.businessDay.getCurrentDate();
    await this.db.transaction(async (tx) => {
      const linesWithPoLineId = dto.lines.map((l) => ({
        ...l,
        purchaseOrderLineId: po.lines.find((pl) => pl.itemId === l.itemId)!.id,
      }));

      await this.goodsReceipts.postReceipt(
        tx,
        po.hotelId,
        businessDate,
        { vendorId: po.vendorId, storeId: po.storeId, purchaseOrderId: po.id, lines: linesWithPoLineId },
        userId
      );

      for (const line of dto.lines) {
        const poLine = po.lines.find((l) => l.itemId === line.itemId)!;
        await tx.purchaseOrderLine.update({
          where: { id: poLine.id },
          data: { receivedQuantity: { increment: line.quantity } },
        });
      }

      const refreshed = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: id } });
      const fullyReceived = refreshed.every((l) => Number(l.receivedQuantity) >= Number(l.quantity));
      if (fullyReceived) {
        await tx.purchaseOrder.update({ where: { id }, data: { status: "received" } });
      }
    });

    return this.findOne(id);
  }
}
