import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateOutletDto } from "./dto/create-outlet.dto";
import { UpdateOutletDto } from "./dto/update-outlet.dto";

@Injectable()
export class OutletService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.outlet.findMany({ orderBy: { name: "asc" } });
  }

  async findOne(id: string) {
    const outlet = await this.db.client.outlet.findUnique({ where: { id } });
    if (!outlet) throw new NotFoundException("Outlet not found");
    return outlet;
  }

  async create(dto: CreateOutletDto) {
    if (dto.taxRateId) {
      // Tenant-scoped read is what actually enforces "this tax rate belongs to this hotel".
      const taxRate = await this.db.client.taxRate.findUnique({ where: { id: dto.taxRateId } });
      if (!taxRate) throw new NotFoundException("Tax rate not found");
    }
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const outlet = await this.db.client.outlet.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "outlet", entityId: outlet.id, after: outlet });
    return outlet;
  }

  async update(id: string, dto: UpdateOutletDto) {
    const before = await this.findOne(id);
    if (dto.taxRateId) {
      const taxRate = await this.db.client.taxRate.findUnique({ where: { id: dto.taxRateId } });
      if (!taxRate) throw new NotFoundException("Tax rate not found");
    }
    const after = await this.db.client.outlet.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "outlet", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.outlet.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "outlet", entityId: id, before });
    return { id };
  }
}
