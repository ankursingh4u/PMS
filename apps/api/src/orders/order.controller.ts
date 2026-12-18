import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { OrderService } from "./order.service";
import { CreateOrderDto } from "./dto/create-order.dto";
import { AddOrderItemDto } from "./dto/add-order-item.dto";

@Controller("orders")
@RequirePermission("pos.operate")
export class OrderController {
  constructor(private readonly orders: OrderService) {}

  @Get()
  list(@Query("outletId") outletId?: string, @Query("status") status?: string) {
    return this.orders.list(outletId, status);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.orders.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateOrderDto, @Req() req: any) {
    return this.orders.create(dto, req.user?.id ?? null);
  }

  @Post(":id/items")
  addItem(@Param("id") id: string, @Body() dto: AddOrderItemDto) {
    return this.orders.addItem(id, dto);
  }

  @Delete(":id/items/:itemId")
  removeItem(@Param("id") id: string, @Param("itemId") itemId: string) {
    return this.orders.removeItem(id, itemId);
  }

  @Patch(":id/confirm")
  confirm(@Param("id") id: string) {
    return this.orders.confirm(id);
  }

  @Post(":id/cancel")
  cancel(@Param("id") id: string) {
    return this.orders.cancel(id);
  }

  @Post(":id/fire")
  fire(@Param("id") id: string, @Req() req: any) {
    return this.orders.fire(id, req.user.id);
  }
}
