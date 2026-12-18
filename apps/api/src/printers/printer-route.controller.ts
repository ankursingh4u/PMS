import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { PrinterRouteService } from "./printer-route.service";
import { CreatePrinterRouteDto } from "./dto/create-printer-route.dto";
import { UpdatePrinterRouteDto } from "./dto/update-printer-route.dto";

@Controller("printer-routes")
@RequirePermission("printer.manage")
export class PrinterRouteController {
  constructor(private readonly routes: PrinterRouteService) {}

  @Get()
  list(@Query("outletId") outletId?: string) {
    return this.routes.list(outletId);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.routes.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePrinterRouteDto) {
    return this.routes.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdatePrinterRouteDto) {
    return this.routes.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.routes.remove(id);
  }
}
