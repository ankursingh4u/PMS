import { BadRequestException, Injectable } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { OrderService } from "../orders/order.service";
import { MenuCategoryService } from "../menu/menu-category.service";
import { MenuItemService } from "../menu/menu-item.service";
import type { QrPayload } from "../qr/qr-token.service";
import { CreatePublicOrderDto } from "./dto/create-public-order.dto";

@Injectable()
export class PublicOrderService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly orders: OrderService,
    private readonly menuCategories: MenuCategoryService,
    private readonly menuItems: MenuItemService
  ) {}

  async getMenu(payload: QrPayload) {
    const [categories, items] = await Promise.all([
      this.menuCategories.list(payload.outletId),
      this.menuItems.list(payload.outletId),
    ]);
    return { categories, items: items.filter((i) => i.active) };
  }

  /**
   * A table order just needs the table from the token. A room order has no
   * guest login to trust, so it's created `unverified` and staff must
   * confirm it (from the POS) before any KOT can be fired from it — and the
   * room's reservation is resolved fresh at request time (not baked into the
   * token), so one printed QR code keeps working across many future stays.
   */
  async createOrder(payload: QrPayload, dto: CreatePublicOrderDto) {
    let reservationId: string | undefined;
    let tableId: string | undefined;

    if (payload.type === "table") {
      tableId = payload.tableId;
    } else {
      const reservation = await this.db.client.reservation.findFirst({
        where: { roomId: payload.roomId, status: "checked_in" },
        orderBy: { checkIn: "desc" },
      });
      if (!reservation) {
        throw new BadRequestException("This room isn't currently occupied");
      }
      reservationId = reservation.id;
    }

    const order = await this.orders.create(
      {
        clientOrderId: dto.clientOrderId,
        outletId: payload.outletId,
        tableId,
        reservationId,
        source: payload.type === "table" ? "qr_table" : "qr_room",
      },
      null
    );

    for (const item of dto.items) {
      await this.orders.addItem(order.id, item);
    }

    return this.orders.findOne(order.id);
  }
}
