import { Controller, Get, Post, Req } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { NightAuditService } from "./night-audit.service";

@Controller("night-audit")
@RequirePermission("night_audit.run")
export class NightAuditController {
  constructor(private readonly nightAudit: NightAuditService) {}

  @Get("precheck")
  precheck() {
    return this.nightAudit.precheck();
  }

  @Post("close")
  close(@Req() req: any) {
    return this.nightAudit.close(req.user.id);
  }
}
