import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { OutletService } from "./outlet.service";
import { CreateOutletDto } from "./dto/create-outlet.dto";
import { UpdateOutletDto } from "./dto/update-outlet.dto";

@Controller("outlets")
@RequirePermission("outlet.manage")
export class OutletController {
  constructor(private readonly outlets: OutletService) {}

  @Get()
  list() {
    return this.outlets.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.outlets.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateOutletDto) {
    return this.outlets.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateOutletDto) {
    return this.outlets.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.outlets.remove(id);
  }
}
