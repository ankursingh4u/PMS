import { Body, Controller, Get, Param, Post, Req } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { CashierShiftService } from "./cashier-shift.service";
import { OpenCashierShiftDto } from "./dto/open-cashier-shift.dto";
import { CloseCashierShiftDto } from "./dto/close-cashier-shift.dto";

@Controller("cashier-shifts")
@RequirePermission("accounts.manage")
export class CashierShiftController {
  constructor(private readonly cashierShifts: CashierShiftService) {}

  @Get()
  list() {
    return this.cashierShifts.list();
  }

  @Get("current")
  getCurrent(@Req() req: any) {
    return this.cashierShifts.getCurrent(req.user.id);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.cashierShifts.findOne(id);
  }

  @Post("open")
  open(@Body() dto: OpenCashierShiftDto, @Req() req: any) {
    return this.cashierShifts.open(dto, req.user.id);
  }

  @Post(":id/close")
  close(@Param("id") id: string, @Body() dto: CloseCashierShiftDto) {
    return this.cashierShifts.close(id, dto);
  }
}
