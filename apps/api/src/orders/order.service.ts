import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ClsService } from "nestjs-cls";
import { Prisma } from "@hotel-suite/db";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { JournalService, BusinessDayService, ACCOUNT_CODES } from "../accounting";
import { StockLedgerService } from "../stock/stock-ledger.service";
import type { StockMove } from "../stock/stock-ledger.service";
import { CreateOrderDto } from "./dto/create-order.dto";
import { AddOrderItemDto } from "./dto/add-order-item.dto";

const INCLUDE = {
  outlet: true,
  table: true,
  items: { include: { menuItem: true, modifiers: true }, orderBy: { createdAt: "asc" as const } },
  kots: { orderBy: { firedAt: "asc" as const } },
  bill: true,
};

function formatKotPayload(outletName: string, tableLabel: string | null, sequenceNo: number, items: { nameSnapshot: string; quantity: number }[]) {
  const lines = [`KOT #${sequenceNo}`, outletName, tableLabel ?? "Room order", "---"];
  for (const item of items) lines.push(`${item.quantity}x ${item.nameSnapshot}`);
  return lines.join("\n");
}

@Injectable()
export class OrderService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly cls: ClsService,
    private readonly journal: JournalService,
    private readonly businessDay: BusinessDayService,
    private readonly stockLedger: StockLedgerService
  ) {}

  list(outletId?: string, status?: string) {
    return this.db.client.order.findMany({
      where: { outletId, status: status as any },
      include: INCLUDE,
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string) {
    const order = await this.db.client.order.findUnique({ where: { id }, include: INCLUDE });
    if (!order) throw new NotFoundException("Order not found");
    return order;
  }

  /**
   * Idempotent create: a retried "create order" after a dropped connection
   * (the airplane-mode scenario) resolves to the SAME order instead of a
   * duplicate, keyed on the client-generated clientOrderId.
   */
  async create(dto: CreateOrderDto, userId: string | null) {
    const hotelId = this.cls.get<string>("hotelId")!;

    const existing = await this.db.client.order.findUnique({
      where: { hotelId_clientOrderId: { hotelId, clientOrderId: dto.clientOrderId } },
    });
    if (existing) return this.findOne(existing.id);

    const outlet = await this.db.client.outlet.findUnique({ where: { id: dto.outletId } });
    if (!outlet) throw new NotFoundException("Outlet not found");
    if (dto.tableId) {
      const table = await this.db.client.diningTable.findUnique({ where: { id: dto.tableId } });
      if (!table || table.outletId !== dto.outletId) throw new NotFoundException("Table not found");
    }
    if (dto.reservationId) {
      const reservation = await this.db.client.reservation.findUnique({ where: { id: dto.reservationId } });
      if (!reservation) throw new NotFoundException("Reservation not found");
    }
    if (dto.guestId) {
      const guest = await this.db.client.guest.findUnique({ where: { id: dto.guestId } });
      if (!guest) throw new NotFoundException("Guest not found");
    }

    let order;
    try {
      // hotelId is injected by TenantPrismaService's extension at runtime.
      order = await this.db.client.order.create({
        data: {
          outletId: dto.outletId,
          tableId: dto.tableId,
          reservationId: dto.reservationId,
          guestId: dto.guestId,
          source: dto.source,
          clientOrderId: dto.clientOrderId,
          unverified: dto.source === "qr_room",
          createdByUserId: userId ?? undefined,
        } as any,
      });
    } catch (e: any) {
      // Two concurrent retries racing past the findUnique check above both
      // try to create — the loser hits the (hotelId, clientOrderId) unique
      // constraint instead of duplicating the order.
      if (e.code === "P2002") {
        const row = await this.db.client.order.findUnique({
          where: { hotelId_clientOrderId: { hotelId, clientOrderId: dto.clientOrderId } },
        });
        if (row) return this.findOne(row.id);
      }
      throw e;
    }

    await this.activityLog.record({ action: "create", entityType: "order", entityId: order.id, after: order });
    return this.findOne(order.id);
  }

  async addItem(orderId: string, dto: AddOrderItemDto) {
    const order = await this.findOne(orderId);
    if (order.status === "cancelled" || order.status === "delivered") {
      throw new BadRequestException(`Cannot add items to a ${order.status} order`);
    }

    const menuItem = await this.db.client.menuItem.findUnique({
      where: { id: dto.menuItemId },
      include: { modifierGroups: { include: { modifiers: true } } },
    });
    if (!menuItem) throw new NotFoundException("Menu item not found");
    if (menuItem.outletId !== order.outletId) {
      throw new BadRequestException("Menu item belongs to a different outlet");
    }

    const allModifiers = menuItem.modifierGroups.flatMap((g) => g.modifiers);
    const selected = dto.modifierIds?.length
      ? allModifiers.filter((m) => dto.modifierIds!.includes(m.id))
      : [];
    if (dto.modifierIds?.length && selected.length !== dto.modifierIds.length) {
      throw new BadRequestException("One or more modifiers do not belong to this menu item");
    }

    await this.db.transaction(async (tx) => {
      const created = await tx.orderItem.create({
        data: {
          hotelId: order.hotelId,
          orderId,
          menuItemId: dto.menuItemId,
          nameSnapshot: menuItem.name,
          pricePaiseSnapshot: menuItem.pricePaise,
          quantity: dto.quantity ?? 1,
        },
      });
      if (selected.length) {
        await tx.orderItemModifier.createMany({
          data: selected.map((m) => ({
            hotelId: order.hotelId,
            orderItemId: created.id,
            modifierId: m.id,
            nameSnapshot: m.name,
            priceDeltaPaiseSnapshot: m.priceDeltaPaise,
          })),
        });
      }
    });

    await this.activityLog.record({ action: "add_item", entityType: "order", entityId: orderId, after: dto });
    return this.findOne(orderId);
  }

  async removeItem(orderId: string, itemId: string) {
    const order = await this.findOne(orderId);
    const item = order.items.find((i) => i.id === itemId);
    if (!item) throw new NotFoundException("Order item not found");
    if (item.status !== "new") {
      throw new BadRequestException("Cannot remove an item that has already been fired");
    }
    await this.db.client.orderItem.delete({ where: { id: itemId } });
    await this.activityLog.record({ action: "remove_item", entityType: "order", entityId: orderId, before: item });
    return this.findOne(orderId);
  }

  /** Staff must confirm an unverified (qr_room) order before any item on it can be fired. */
  async confirm(orderId: string) {
    const order = await this.findOne(orderId);
    if (!order.unverified) return order;
    const after = await this.db.client.order.update({
      where: { id: orderId },
      data: { unverified: false, status: "confirmed" },
    });
    await this.activityLog.record({
      action: "confirm",
      entityType: "order",
      entityId: orderId,
      before: { unverified: true },
      after: { unverified: false },
    });
    return this.findOne(after.id);
  }

  async cancel(orderId: string) {
    const order = await this.findOne(orderId);
    if (order.status === "delivered") throw new BadRequestException("Cannot cancel a delivered order");
    await this.db.client.order.update({ where: { id: orderId }, data: { status: "cancelled" } });
    await this.activityLog.record({
      action: "cancel",
      entityType: "order",
      entityId: orderId,
      before: { status: order.status },
      after: { status: "cancelled" },
    });
    return this.findOne(orderId);
  }

  /**
   * For each newly-fired item with recipe lines, consumes the matching
   * ingredient quantity from that ingredient's default store and posts one
   * GL entry (Dr COGS, Cr Inventory Asset) for the whole KOT — gated by
   * OrderItem.stockPosted, same "posted exactly once" shape as every other
   * idempotent posting in this codebase. An item with no recipe, or whose
   * ingredient has no defaultStoreId configured, is skipped gracefully —
   * recipe-driven costing is additive, never a reason to block a KOT.
   */
  private async postRecipeConsumption(
    tx: Prisma.TransactionClient,
    hotelId: string,
    businessDate: Date,
    kotId: string,
    items: { id: string; menuItemId: string; quantity: number }[]
  ) {
    const recipeLines = await tx.recipeLine.findMany({
      where: { menuItemId: { in: items.map((i) => i.menuItemId) } },
      include: { item: true },
    });

    await tx.orderItem.updateMany({
      where: { id: { in: items.map((i) => i.id) } },
      data: { stockPosted: true },
    });
    if (!recipeLines.length) return;

    const linesByMenuItem = new Map<string, typeof recipeLines>();
    for (const line of recipeLines) {
      linesByMenuItem.set(line.menuItemId, [...(linesByMenuItem.get(line.menuItemId) ?? []), line]);
    }

    const moves: StockMove[] = [];
    let totalCostPaise = 0;

    for (const item of items) {
      const lines = linesByMenuItem.get(item.menuItemId);
      if (!lines?.length) continue;
      for (const line of lines) {
        if (!line.item.defaultStoreId) continue; // not tracked — skip gracefully
        const quantity = Number(line.quantityPerServing) * item.quantity;
        moves.push({
          storeId: line.item.defaultStoreId,
          itemId: line.itemId,
          entryType: "consumption",
          quantity: -quantity,
          referenceType: "order_item",
          referenceId: item.id,
        });
        const unitCostPaise = await this.stockLedger.getWeightedAverageCostPaise(line.itemId);
        totalCostPaise += Math.round(unitCostPaise * quantity);
      }
    }
    if (!moves.length) return;

    await this.stockLedger.postMany(tx, hotelId, moves);

    if (totalCostPaise > 0) {
      await this.journal.post(tx, hotelId, {
        businessDate,
        description: "Recipe-driven stock consumption",
        sourceType: "kot",
        sourceId: kotId,
        lines: [
          { accountCode: ACCOUNT_CODES.COGS, debitPaise: totalCostPaise },
          { accountCode: ACCOUNT_CODES.INVENTORY_ASSET, creditPaise: totalCostPaise },
        ],
      });
    }
  }

  /**
   * Fires a KOT and routes print jobs by station. Idempotent against retries:
   * only ever selects OrderItem rows still `new`, so firing twice (e.g. a
   * captain-app retry after a dropped connection) finds nothing left to fire
   * the second time and is a safe no-op — no duplicate Kot, no duplicate
   * PrintJobs.
   */
  async fire(orderId: string, userId: string) {
    const order = await this.findOne(orderId);
    if (order.unverified) {
      throw new BadRequestException("Confirm this order before firing a KOT");
    }
    if (order.status === "cancelled") {
      throw new BadRequestException("Cannot fire a KOT on a cancelled order");
    }
    const businessDate = await this.businessDay.getCurrentDate();

    const result = await this.db.transaction(async (tx) => {
      // Locks the order row so two overlapping fire() calls on the same
      // order (not just a sequential retry, but a genuine race) serialize:
      // the second one only proceeds once the first has committed its items
      // as `fired`, at which point it finds nothing left to fire.
      await tx.$queryRaw`SELECT 1 FROM "order" WHERE id = ${orderId} FOR UPDATE`;

      const newItems = await tx.orderItem.findMany({
        where: { orderId, status: "new" },
        include: { menuItem: true },
      });
      if (!newItems.length) return null;

      const seqRows = await tx.$queryRaw<{ last_seq: number }[]>`
        INSERT INTO kot_sequence (id, hotel_id, outlet_id, last_seq)
        VALUES (gen_random_uuid(), ${order.hotelId}, ${order.outletId}, 1)
        ON CONFLICT (hotel_id, outlet_id)
        DO UPDATE SET last_seq = kot_sequence.last_seq + 1
        RETURNING last_seq
      `;
      const sequenceNo = seqRows[0].last_seq;

      const kot = await tx.kot.create({
        data: {
          hotelId: order.hotelId,
          orderId,
          outletId: order.outletId,
          sequenceNo,
          firedByUserId: userId,
        },
      });

      await tx.orderItem.updateMany({
        where: { id: { in: newItems.map((i) => i.id) } },
        data: { kotId: kot.id, status: "fired" },
      });

      await this.postRecipeConsumption(tx, order.hotelId, businessDate, kot.id, newItems);

      await tx.order.update({ where: { id: orderId }, data: { status: "preparing" } });

      // Split fired items by station and route one PrintJob per station's printer.
      // One batched lookup for all stations instead of one round trip each —
      // this transaction already makes several sequential queries, and each
      // round trip matters against this dev setup's SSH-tunneled DB latency.
      const byStation = new Map<string, typeof newItems>();
      for (const item of newItems) {
        const key = item.menuItem.station;
        byStation.set(key, [...(byStation.get(key) ?? []), item]);
      }

      const routes = await tx.printerRoute.findMany({
        where: { outletId: order.outletId, station: { in: [...byStation.keys()] as any } },
      });
      const routeByStation = new Map(routes.map((r) => [r.station, r]));

      const printJobs = [...byStation.entries()].flatMap(([station, items]) => {
        const route = routeByStation.get(station as any);
        if (!route) return []; // no printer configured for this station — nothing to queue
        const payload = formatKotPayload(order.outlet.name, order.table?.label ?? null, sequenceNo, items);
        return [{ hotelId: order.hotelId, kotId: kot.id, printerId: route.printerId, payload }];
      });
      if (printJobs.length) {
        await tx.printJob.createMany({ data: printJobs });
      }

      await this.activityLog.recordTx(tx, order.hotelId, {
        action: "fire_kot",
        entityType: "kot",
        entityId: kot.id,
        after: { orderId, itemCount: newItems.length },
      });

      return kot;
    }, { timeout: 15000 });

    return { order: await this.findOne(orderId), kot: result };
  }

  async markItemPrepared(orderId: string, itemId: string) {
    const order = await this.findOne(orderId);
    const item = order.items.find((i) => i.id === itemId);
    if (!item) throw new NotFoundException("Order item not found");
    if (item.status !== "fired") throw new BadRequestException("Only a fired item can be marked prepared");
    await this.db.client.orderItem.update({ where: { id: itemId }, data: { status: "prepared" } });

    const after = await this.findOne(orderId);
    if (after.items.every((i) => i.status === "prepared" || i.status === "cancelled")) {
      await this.db.client.order.update({ where: { id: orderId }, data: { status: "delivered" } });
    }
    await this.activityLog.record({ action: "mark_prepared", entityType: "order", entityId: orderId, after: { itemId } });
    return this.findOne(orderId);
  }
}
