import { Controller, Get } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";

/** Read-only — reason codes are pre-seeded constants, not managed by staff in Phase 2. */
@Controller("reason-codes")
@RequirePermission("folio.manage")
export class ReasonCodeController {
  constructor(private readonly db: TenantPrismaService) {}

  @Get()
  list() {
    return this.db.client.reasonCode.findMany({ orderBy: { label: "asc" } });
  }
}
