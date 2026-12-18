import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { CurrentUser, AuthenticatedUser } from "../common/decorators/current-user.decorator";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { FolioService } from "./folio.service";
import { AddFolioLineDto } from "./dto/add-folio-line.dto";
import { VoidLineDto } from "./dto/void-line.dto";
import { AddPaymentDto } from "./dto/add-payment.dto";
import { AddRefundDto } from "./dto/add-refund.dto";

@Controller("folios")
@RequirePermission("folio.manage")
export class FolioController {
  constructor(private readonly folios: FolioService) {}

  @Get(":id")
  getFolio(@Param("id") id: string) {
    return this.folios.getFolio(id);
  }

  @Post(":id/lines")
  addLine(@Param("id") id: string, @Body() dto: AddFolioLineDto, @CurrentUser() user: AuthenticatedUser) {
    return this.folios.addLine(id, dto, user.id);
  }

  @Post(":id/lines/:lineId/void")
  voidLine(
    @Param("id") id: string,
    @Param("lineId") lineId: string,
    @Body() dto: VoidLineDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.folios.voidLine(id, lineId, dto, user.id);
  }

  @Post(":id/payments")
  addPayment(@Param("id") id: string, @Body() dto: AddPaymentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.folios.addPayment(id, dto, user.id);
  }

  @Post(":id/refunds")
  addRefund(@Param("id") id: string, @Body() dto: AddRefundDto, @CurrentUser() user: AuthenticatedUser) {
    return this.folios.addRefund(id, dto, user.id);
  }

  @Post(":id/checkout")
  @RequirePermission("invoice.issue")
  checkout(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.folios.checkout(id, user.id);
  }
}
