import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { MenuItemService } from "./menu-item.service";
import { CreateMenuItemDto } from "./dto/create-menu-item.dto";
import { UpdateMenuItemDto } from "./dto/update-menu-item.dto";

@Controller("menu/items")
@RequirePermission("menu.manage")
export class MenuItemController {
  constructor(private readonly items: MenuItemService) {}

  @Get()
  list(@Query("outletId") outletId?: string) {
    return this.items.list(outletId);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.items.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateMenuItemDto) {
    return this.items.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateMenuItemDto) {
    return this.items.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.items.remove(id);
  }
}
