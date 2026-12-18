import { Controller, Get, Param } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { VendorBillService } from "./vendor-bill.service";

@Controller("vendor-bills")
@RequirePermission("accounts.manage")
export class VendorBillController {
  constructor(private readonly vendorBills: VendorBillService) {}

  @Get()
  list() {
    return this.vendorBills.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.vendorBills.findOne(id);
  }
}
