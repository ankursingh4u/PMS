import { Body, Controller, Get, Post, Query, Req } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { VendorPaymentService } from "./vendor-payment.service";
import { CreateVendorPaymentDto } from "./dto/create-vendor-payment.dto";

@Controller("vendor-payments")
@RequirePermission("accounts.manage")
export class VendorPaymentController {
  constructor(private readonly vendorPayments: VendorPaymentService) {}

  @Get()
  list(@Query("vendorBillId") vendorBillId?: string) {
    return this.vendorPayments.list(vendorBillId);
  }

  @Post()
  create(@Body() dto: CreateVendorPaymentDto, @Req() req: any) {
    return this.vendorPayments.create(dto, req.user.id);
  }
}
