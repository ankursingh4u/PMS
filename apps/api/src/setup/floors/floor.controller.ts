import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../../common/decorators/require-permission.decorator";
import { FloorService } from "./floor.service";
import { CreateFloorDto } from "./dto/create-floor.dto";
import { UpdateFloorDto } from "./dto/update-floor.dto";

@Controller("floors")
@RequirePermission("floor.manage")
export class FloorController {
  constructor(private readonly floors: FloorService) {}

  @Get()
  list() {
    return this.floors.list();
  }

  @Post()
  create(@Body() dto: CreateFloorDto) {
    return this.floors.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateFloorDto) {
    return this.floors.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.floors.remove(id);
  }
}
