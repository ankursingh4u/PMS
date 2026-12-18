import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateItemDto } from "./dto/create-item.dto";
import { UpdateItemDto } from "./dto/update-item.dto";

@Injectable()
export class ItemService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.item.findMany({ orderBy: { name: "asc" } });
  }

  async findOne(id: string) {
    const item = await this.db.client.item.findUnique({ where: { id } });
    if (!item) throw new NotFoundException("Item not found");
    return item;
  }

  private async assertStoreOwned(storeId?: string) {
    if (!storeId) return;
    // Tenant-scoped read is what actually enforces "this store belongs to this hotel".
    const store = await this.db.client.store.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException("Store not found");
  }

  async create(dto: CreateItemDto) {
    await this.assertStoreOwned(dto.defaultStoreId);
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const item = await this.db.client.item.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "item", entityId: item.id, after: item });
    return item;
  }

  async update(id: string, dto: UpdateItemDto) {
    const before = await this.findOne(id);
    if (dto.defaultStoreId) await this.assertStoreOwned(dto.defaultStoreId);
    const after = await this.db.client.item.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "item", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.item.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "item", entityId: id, before });
    return { id };
  }
}
