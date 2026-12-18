import { Module } from "@nestjs/common";
import { MenuCategoryController } from "./menu-category.controller";
import { MenuCategoryService } from "./menu-category.service";
import { MenuItemController } from "./menu-item.controller";
import { MenuItemService } from "./menu-item.service";

@Module({
  controllers: [MenuCategoryController, MenuItemController],
  providers: [MenuCategoryService, MenuItemService],
  exports: [MenuCategoryService, MenuItemService],
})
export class MenuModule {}
