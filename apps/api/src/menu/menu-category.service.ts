import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateMenuCategoryDto } from "./dto/create-menu-category.dto";
import { UpdateMenuCategoryDto } from "./dto/update-menu-category.dto";

@Injectable()
export class MenuCategoryService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list(outletId?: string) {
    return this.db.client.menuCategory.findMany({
      where: outletId ? { outletId } : undefined,
      include: { outlet: true },
      orderBy: { sortOrder: "asc" },
    });
  }

  async findOne(id: string) {
    const category = await this.db.client.menuCategory.findUnique({ where: { id } });
    if (!category) throw new NotFoundException("Menu category not found");
    return category;
  }

  async create(dto: CreateMenuCategoryDto) {
    // Tenant-scoped read is what actually enforces "this outlet belongs to this hotel".
    const outlet = await this.db.client.outlet.findUnique({ where: { id: dto.outletId } });
    if (!outlet) throw new NotFoundException("Outlet not found");

    // hotelId is injected by TenantPrismaService's extension at runtime.
    const category = await this.db.client.menuCategory.create({ data: dto as any });
    await this.activityLog.record({
      action: "create",
      entityType: "menu_category",
      entityId: category.id,
      after: category,
    });
    return category;
  }

  async update(id: string, dto: UpdateMenuCategoryDto) {
    const before = await this.findOne(id);
    const after = await this.db.client.menuCategory.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "menu_category", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.menuCategory.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "menu_category", entityId: id, before });
    return { id };
  }
}
