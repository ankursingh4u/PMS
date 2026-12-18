import { Module } from "@nestjs/common";
import { JournalModule } from "../accounting";
import { AccountController } from "./account.controller";
import { VendorBillController } from "./vendor-bill.controller";
import { VendorBillService } from "./vendor-bill.service";
import { VendorPaymentController } from "./vendor-payment.controller";
import { VendorPaymentService } from "./vendor-payment.service";
import { CashierShiftController } from "./cashier-shift.controller";
import { CashierShiftService } from "./cashier-shift.service";

@Module({
  imports: [JournalModule],
  controllers: [AccountController, VendorBillController, VendorPaymentController, CashierShiftController],
  providers: [VendorBillService, VendorPaymentService, CashierShiftService],
  exports: [VendorBillService, VendorPaymentService, CashierShiftService],
})
export class AccountsModule {}
