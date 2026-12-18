import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { HealthService } from "./health.service";
import { NoTenant } from "../common/decorators/no-tenant.decorator";

@Controller("health")
@NoTenant()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async check() {
    try {
      return await this.health.check();
    } catch {
      throw new ServiceUnavailableException({ status: "error", database: "unreachable" });
    }
  }
}
