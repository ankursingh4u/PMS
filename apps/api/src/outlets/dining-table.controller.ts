import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { DiningTableService } from "./dining-table.service";
import { CreateDiningTableDto } from "./dto/create-dining-table.dto";
import { UpdateDiningTableDto } from "./dto/update-dining-table.dto";

@Controller("tables")
@RequirePermission("outlet.manage")
export class DiningTableController {
  constructor(private readonly tables: DiningTableService) {}

  @Get()
  list(@Query("outletId") outletId?: string) {
    return this.tables.list(outletId);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.tables.findOne(id);
  }

  @Get(":id/qr")
  generateQr(@Param("id") id: string) {
    return this.tables.generateQr(id);
  }

  @Post()
  create(@Body("outletId") outletId: string, @Body() dto: CreateDiningTableDto) {
    return this.tables.create(outletId, dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateDiningTableDto) {
    return this.tables.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.tables.remove(id);
  }
}
