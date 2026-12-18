import { Module } from "@nestjs/common";
import { ItemController } from "./item.controller";
import { ItemService } from "./item.service";
import { StoreEntityController } from "./store-entity.controller";
import { StoreEntityService } from "./store-entity.service";
import { VendorController } from "./vendor.controller";
import { VendorService } from "./vendor.service";

@Module({
  controllers: [ItemController, StoreEntityController, VendorController],
  providers: [ItemService, StoreEntityService, VendorService],
  exports: [ItemService, StoreEntityService, VendorService],
})
export class StoreModule {}
