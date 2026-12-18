import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { ReservationService } from "./reservation.service";
import { CreateReservationDto } from "./dto/create-reservation.dto";
import { AssignRoomDto } from "./dto/assign-room.dto";
import { CheckInDto } from "./dto/check-in.dto";
import { ReasonNoteDto } from "./dto/reason-note.dto";

@Controller("reservations")
@RequirePermission("reservation.manage")
export class ReservationController {
  constructor(private readonly reservations: ReservationService) {}

  @Get()
  list(@Query("status") status?: string) {
    return this.reservations.list(status);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.reservations.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateReservationDto) {
    return this.reservations.create(dto);
  }

  @Patch(":id/assign-room")
  assignRoom(@Param("id") id: string, @Body() dto: AssignRoomDto) {
    return this.reservations.assignRoom(id, dto);
  }

  @Patch(":id/check-in")
  checkIn(@Param("id") id: string, @Body() dto: CheckInDto) {
    return this.reservations.checkIn(id, dto);
  }

  @Patch(":id/cancel")
  cancel(@Param("id") id: string, @Body() dto: ReasonNoteDto) {
    return this.reservations.cancel(id, dto);
  }

  @Patch(":id/no-show")
  noShow(@Param("id") id: string, @Body() dto: ReasonNoteDto) {
    return this.reservations.noShow(id, dto);
  }
}
