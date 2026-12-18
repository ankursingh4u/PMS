import { Injectable, NotFoundException } from "@nestjs/common";
import { Station } from "@hotel-suite/db";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { OrderService } from "../orders/order.service";

const INCLUDE = {
  order: { include: { outlet: true, table: true } },
  items: { include: { menuItem: true, modifiers: true } },
};

@Injectable()
export class KotService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly orders: OrderService
  ) {}

  /** For the kitchen display: KOTs for an outlet, optionally filtered to one station's items. */
  async list(outletId?: string, station?: Station) {
    const kots = await this.db.client.kot.findMany({
      where: { outletId },
      include: INCLUDE,
      orderBy: { firedAt: "asc" },
    });
    if (!station) return kots;
    return kots
      .map((kot) => ({ ...kot, items: kot.items.filter((i) => i.menuItem.station === station) }))
      .filter((kot) => kot.items.length > 0);
  }

  async markItemPrepared(kotId: string, itemId: string) {
    const kot = await this.db.client.kot.findUnique({ where: { id: kotId } });
    if (!kot) throw new NotFoundException("KOT not found");
    return this.orders.markItemPrepared(kot.orderId, itemId);
  }
}
