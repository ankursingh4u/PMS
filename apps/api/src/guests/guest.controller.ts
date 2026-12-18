import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { GuestService } from "./guest.service";
import { CreateGuestDto } from "./dto/create-guest.dto";
import { UpdateGuestDto } from "./dto/update-guest.dto";

@Controller("guests")
@RequirePermission("guest.manage")
export class GuestController {
  constructor(private readonly guests: GuestService) {}

  @Get()
  list() {
    return this.guests.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.guests.findOneMasked(id);
  }

  @Get(":id/full")
  @RequirePermission("guest.view_full_id")
  findOneFull(@Param("id") id: string) {
    return this.guests.findOneFull(id);
  }

  @Post()
  create(@Body() dto: CreateGuestDto) {
    return this.guests.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateGuestDto) {
    return this.guests.update(id, dto);
  }
}
