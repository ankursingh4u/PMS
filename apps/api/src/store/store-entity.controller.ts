import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { StoreEntityService } from "./store-entity.service";
import { CreateStoreDto } from "./dto/create-store.dto";
import { UpdateStoreDto } from "./dto/update-store.dto";

@Controller("stores")
@RequirePermission("store.manage")
export class StoreEntityController {
  constructor(private readonly stores: StoreEntityService) {}

  @Get()
  list() {
    return this.stores.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.stores.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateStoreDto) {
    return this.stores.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateStoreDto) {
    return this.stores.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.stores.remove(id);
  }
}
