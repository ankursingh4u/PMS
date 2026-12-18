import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../../tenant/tenant-prisma.service";
import { ActivityLogService } from "../../activity-log/activity-log.service";
import { CreateTaxRateDto } from "./dto/create-tax-rate.dto";
import { UpdateTaxRateDto } from "./dto/update-tax-rate.dto";

@Injectable()
export class TaxRateService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.taxRate.findMany({ orderBy: { name: "asc" } });
  }

  async create(dto: CreateTaxRateDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const taxRate = await this.db.client.taxRate.create({ data: dto as any });
    await this.activityLog.record({
      action: "create",
      entityType: "tax_rate",
      entityId: taxRate.id,
      after: taxRate,
    });
    return taxRate;
  }

  async update(id: string, dto: UpdateTaxRateDto) {
    const before = await this.db.client.taxRate.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Tax rate not found");
    const after = await this.db.client.taxRate.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "tax_rate", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.db.client.taxRate.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Tax rate not found");
    await this.db.client.taxRate.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "tax_rate", entityId: id, before });
    return { id };
  }
}
