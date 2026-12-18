import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { PrinterService } from "./printer.service";
import { CreatePrinterDto } from "./dto/create-printer.dto";
import { UpdatePrinterDto } from "./dto/update-printer.dto";

@Controller("printers")
@RequirePermission("printer.manage")
export class PrinterController {
  constructor(private readonly printers: PrinterService) {}

  @Get()
  list() {
    return this.printers.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.printers.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePrinterDto) {
    return this.printers.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdatePrinterDto) {
    return this.printers.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.printers.remove(id);
  }
}
