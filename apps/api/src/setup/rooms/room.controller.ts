import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../../common/decorators/require-permission.decorator";
import { RoomService } from "./room.service";
import { CreateRoomDto } from "./dto/create-room.dto";
import { UpdateRoomDto } from "./dto/update-room.dto";

@Controller("rooms")
@RequirePermission("room.manage")
export class RoomController {
  constructor(private readonly rooms: RoomService) {}

  @Get()
  list() {
    return this.rooms.list();
  }

  /** Reception's Today screen — a different concern than room setup, so a different permission. */
  @Get("board")
  @RequirePermission("reservation.manage")
  board() {
    return this.rooms.board();
  }

  @Get(":id/qr")
  generateQr(@Param("id") id: string) {
    return this.rooms.generateQr(id);
  }

  @Post()
  create(@Body() dto: CreateRoomDto) {
    return this.rooms.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateRoomDto) {
    return this.rooms.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.rooms.remove(id);
  }
}
