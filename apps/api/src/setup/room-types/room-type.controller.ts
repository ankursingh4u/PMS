import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../../common/decorators/require-permission.decorator";
import { RoomTypeService } from "./room-type.service";
import { CreateRoomTypeDto } from "./dto/create-room-type.dto";
import { UpdateRoomTypeDto } from "./dto/update-room-type.dto";

@Controller("room-types")
@RequirePermission("room_type.manage")
export class RoomTypeController {
  constructor(private readonly roomTypes: RoomTypeService) {}

  @Get()
  list() {
    return this.roomTypes.list();
  }

  @Post()
  create(@Body() dto: CreateRoomTypeDto) {
    return this.roomTypes.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateRoomTypeDto) {
    return this.roomTypes.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.roomTypes.remove(id);
  }
}
