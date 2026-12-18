import { Body, Controller, Get, Param, Post, Query, Req } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { BillService } from "./bill.service";
import { SettleBillDto } from "./dto/settle-bill.dto";

@Controller("bills")
@RequirePermission("pos.operate")
export class BillController {
  constructor(private readonly bills: BillService) {}

  @Get()
  listByReservation(@Query("reservationId") reservationId: string) {
    return this.bills.listByReservation(reservationId);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.bills.findOne(id);
  }

  @Post()
  generate(@Body("orderId") orderId: string) {
    return this.bills.generate(orderId);
  }

  @Post(":id/settle")
  settle(@Param("id") id: string, @Body() dto: SettleBillDto, @Req() req: any) {
    return this.bills.settle(id, dto, req.user.id);
  }
}
