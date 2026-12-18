import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { NoTenant } from "../common/decorators/no-tenant.decorator";
import { QrTokenGuard } from "../qr/qr-token.guard";
import type { QrPayload } from "../qr/qr-token.service";
import { PublicOrderService } from "./public-order.service";
import { CreatePublicOrderDto } from "./dto/create-public-order.dto";

/** Guest-facing, no login — see QrTokenGuard for the auth model. */
@Controller("public")
@NoTenant()
@UseGuards(QrTokenGuard)
export class PublicOrderController {
  constructor(private readonly publicOrders: PublicOrderService) {}

  @Get("menu")
  getMenu(@Req() req: { qrPayload: QrPayload }) {
    return this.publicOrders.getMenu(req.qrPayload);
  }

  @Post("orders")
  createOrder(@Req() req: { qrPayload: QrPayload }, @Body() dto: CreatePublicOrderDto) {
    return this.publicOrders.createOrder(req.qrPayload, dto);
  }
}
