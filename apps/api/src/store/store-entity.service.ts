import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateStoreDto } from "./dto/create-store.dto";
import { UpdateStoreDto } from "./dto/update-store.dto";

@Injectable()
export class StoreEntityService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.store.findMany({ orderBy: { name: "asc" } });
  }

  async findOne(id: string) {
    const store = await this.db.client.store.findUnique({ where: { id } });
    if (!store) throw new NotFoundException("Store not found");
    return store;
  }

  async create(dto: CreateStoreDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const store = await this.db.client.store.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "store", entityId: store.id, after: store });
    return store;
  }

  async update(id: string, dto: UpdateStoreDto) {
    const before = await this.findOne(id);
    const after = await this.db.client.store.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "store", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.store.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "store", entityId: id, before });
    return { id };
  }
}
