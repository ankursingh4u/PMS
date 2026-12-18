import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { ItemService } from "./item.service";
import { CreateItemDto } from "./dto/create-item.dto";
import { UpdateItemDto } from "./dto/update-item.dto";

@Controller("items")
@RequirePermission("item.manage")
export class ItemController {
  constructor(private readonly items: ItemService) {}

  @Get()
  list() {
    return this.items.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.items.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateItemDto) {
    return this.items.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateItemDto) {
    return this.items.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.items.remove(id);
  }
}
