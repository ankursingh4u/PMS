import { Module } from "@nestjs/common";
import { QrTokenModule } from "../qr/qr-token.module";
import { OrderModule } from "../orders/order.module";
import { MenuModule } from "../menu/menu.module";
import { PublicOrderController } from "./public-order.controller";
import { PublicOrderService } from "./public-order.service";

@Module({
  imports: [QrTokenModule, OrderModule, MenuModule],
  controllers: [PublicOrderController],
  providers: [PublicOrderService],
})
export class PublicOrderModule {}
