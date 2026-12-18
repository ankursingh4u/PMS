import { Module } from "@nestjs/common";
import { OrderModule } from "../orders/order.module";
import { KotController } from "./kot.controller";
import { KotService } from "./kot.service";

@Module({
  imports: [OrderModule],
  controllers: [KotController],
  providers: [KotService],
})
export class KotModule {}
