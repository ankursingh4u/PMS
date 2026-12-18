import { Controller, Get, Param, Patch, Query } from "@nestjs/common";
import { Station } from "@hotel-suite/db";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { KotService } from "./kot.service";

@Controller("kots")
@RequirePermission("kitchen.view")
export class KotController {
  constructor(private readonly kots: KotService) {}

  @Get()
  list(@Query("outletId") outletId?: string, @Query("station") station?: Station) {
    return this.kots.list(outletId, station);
  }

  @Patch(":id/items/:itemId/prepare")
  markItemPrepared(@Param("id") id: string, @Param("itemId") itemId: string) {
    return this.kots.markItemPrepared(id, itemId);
  }
}
