import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../../tenant/tenant-prisma.service";
import { ActivityLogService } from "../../activity-log/activity-log.service";
import { CreateFloorDto } from "./dto/create-floor.dto";
import { UpdateFloorDto } from "./dto/update-floor.dto";

@Injectable()
export class FloorService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.floor.findMany({ orderBy: { sortOrder: "asc" } });
  }

  async create(dto: CreateFloorDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const floor = await this.db.client.floor.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "floor", entityId: floor.id, after: floor });
    return floor;
  }

  async update(id: string, dto: UpdateFloorDto) {
    const before = await this.db.client.floor.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Floor not found");
    const after = await this.db.client.floor.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "floor", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.db.client.floor.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Floor not found");
    await this.db.client.floor.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "floor", entityId: id, before });
    return { id };
  }
}
