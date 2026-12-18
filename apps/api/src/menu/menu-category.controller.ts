import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { MenuCategoryService } from "./menu-category.service";
import { CreateMenuCategoryDto } from "./dto/create-menu-category.dto";
import { UpdateMenuCategoryDto } from "./dto/update-menu-category.dto";

@Controller("menu/categories")
@RequirePermission("menu.manage")
export class MenuCategoryController {
  constructor(private readonly categories: MenuCategoryService) {}

  @Get()
  list(@Query("outletId") outletId?: string) {
    return this.categories.list(outletId);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.categories.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateMenuCategoryDto) {
    return this.categories.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateMenuCategoryDto) {
    return this.categories.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.categories.remove(id);
  }
}
