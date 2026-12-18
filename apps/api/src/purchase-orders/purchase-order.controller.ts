import { Body, Controller, Get, Param, Patch, Post, Req } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { PurchaseOrderService } from "./purchase-order.service";
import { CreatePurchaseOrderDto } from "./dto/create-purchase-order.dto";
import { ReceiveGoodsDto } from "./dto/receive-goods.dto";

@Controller("purchase-orders")
@RequirePermission("purchase.manage")
export class PurchaseOrderController {
  constructor(private readonly purchaseOrders: PurchaseOrderService) {}

  @Get()
  list() {
    return this.purchaseOrders.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.purchaseOrders.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePurchaseOrderDto) {
    return this.purchaseOrders.create(dto);
  }

  @Patch(":id/send")
  send(@Param("id") id: string) {
    return this.purchaseOrders.send(id);
  }

  @Post(":id/receive")
  receive(@Param("id") id: string, @Body() dto: ReceiveGoodsDto, @Req() req: any) {
    return this.purchaseOrders.receive(id, dto, req.user.id);
  }
}
