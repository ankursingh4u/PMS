import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ClsModule } from "nestjs-cls";
import { HealthModule } from "./health/health.module";
import { TenantModule } from "./tenant/tenant.module";
import { TenantGuard } from "./tenant/tenant.guard";
import { AuthModule } from "./auth/auth.module";
import { AuthGuard } from "./auth/auth.guard";
import { PermissionGuard } from "./auth/permission.guard";
import { ActivityLogModule } from "./activity-log/activity-log.module";
import { FloorModule } from "./setup/floors/floor.module";
import { TaxRateModule } from "./setup/tax-rates/tax-rate.module";
import { RoomTypeModule } from "./setup/room-types/room-type.module";
import { RoomModule } from "./setup/rooms/room.module";
import { UserModule } from "./users/user.module";
import { RoleModule } from "./roles/role.module";
import { GuestModule } from "./guests/guest.module";
import { ReservationModule } from "./reservations/reservation.module";
import { FolioModule } from "./folios/folio.module";
import { InvoiceModule } from "./invoices/invoice.module";
import { ReasonCodeModule } from "./reason-codes/reason-code.module";
import { OutletModule } from "./outlets/outlet.module";
import { MenuModule } from "./menu/menu.module";
import { OrderModule } from "./orders/order.module";
import { KotModule } from "./kots/kot.module";
import { BillModule } from "./bills/bill.module";
import { PrinterModule } from "./printers/printer.module";
import { QrTokenModule } from "./qr/qr-token.module";
import { PublicOrderModule } from "./public/public-order.module";

@Module({
  imports: [
    ClsModule.forRoot({ global: true, middleware: { mount: true } }),
    TenantModule,
    ActivityLogModule,
    AuthModule,
    HealthModule,
    FloorModule,
    TaxRateModule,
    RoomTypeModule,
    RoomModule,
    UserModule,
    RoleModule,
    GuestModule,
    ReservationModule,
    FolioModule,
    InvoiceModule,
    ReasonCodeModule,
    OutletModule,
    MenuModule,
    OrderModule,
    KotModule,
    BillModule,
    PrinterModule,
    QrTokenModule,
    PublicOrderModule,
  ],
  providers: [
    // Order matters: tenant resolved -> token checked against it -> permission grants loaded.
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
})
export class AppModule {}
