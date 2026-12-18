import { Controller, Get } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";

/** Read-only — the chart of accounts is seeded per hotel, not user-editable in Phase 4. */
@Controller("accounts")
@RequirePermission("reports.view")
export class AccountController {
  constructor(private readonly db: TenantPrismaService) {}

  @Get()
  list() {
    return this.db.client.account.findMany({ orderBy: { code: "asc" } });
  }
}
