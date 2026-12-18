import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateMenuItemDto } from "./dto/create-menu-item.dto";
import { UpdateMenuItemDto } from "./dto/update-menu-item.dto";
import { ModifierGroupDto } from "./dto/modifier-group.dto";

const INCLUDE = { modifierGroups: { include: { modifiers: true } } };

@Injectable()
export class MenuItemService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list(outletId?: string) {
    return this.db.client.menuItem.findMany({
      where: outletId ? { outletId } : undefined,
      include: INCLUDE,
      orderBy: { name: "asc" },
    });
  }

  async findOne(id: string) {
    const item = await this.db.client.menuItem.findUnique({ where: { id }, include: INCLUDE });
    if (!item) throw new NotFoundException("Menu item not found");
    return item;
  }

  /** Replaces all modifier groups/modifiers wholesale — catalog setup data, not transactional. */
  private async replaceModifierGroups(hotelId: string, menuItemId: string, groups: ModifierGroupDto[]) {
    return this.db.transaction(async (tx) => {
      await tx.modifierGroup.deleteMany({ where: { menuItemId } });
      for (const group of groups) {
        const createdGroup = await tx.modifierGroup.create({
          data: {
            hotelId,
            menuItemId,
            name: group.name,
            minSelect: group.minSelect ?? 0,
            maxSelect: group.maxSelect ?? 1,
          },
        });
        if (group.modifiers.length) {
          await tx.modifier.createMany({
            data: group.modifiers.map((m) => ({
              hotelId,
              modifierGroupId: createdGroup.id,
              name: m.name,
              priceDeltaPaise: m.priceDeltaPaise ?? 0,
            })),
          });
        }
      }
    });
  }

  async create(dto: CreateMenuItemDto) {
    const outlet = await this.db.client.outlet.findUnique({ where: { id: dto.outletId } });
    if (!outlet) throw new NotFoundException("Outlet not found");
    // Tenant-scoped read is what actually enforces "this category belongs to this hotel".
    const category = await this.db.client.menuCategory.findUnique({ where: { id: dto.categoryId } });
    if (!category) throw new NotFoundException("Menu category not found");
    if (dto.taxRateId) {
      const taxRate = await this.db.client.taxRate.findUnique({ where: { id: dto.taxRateId } });
      if (!taxRate) throw new NotFoundException("Tax rate not found");
    }

    const { modifierGroups, ...rest } = dto;
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const item = await this.db.client.menuItem.create({ data: rest as any });

    if (modifierGroups?.length) {
      await this.replaceModifierGroups(outlet.hotelId, item.id, modifierGroups);
    }

    const full = await this.findOne(item.id);
    await this.activityLog.record({ action: "create", entityType: "menu_item", entityId: item.id, after: full });
    return full;
  }

  async update(id: string, dto: UpdateMenuItemDto) {
    const before = await this.findOne(id);
    if (dto.categoryId) {
      const category = await this.db.client.menuCategory.findUnique({ where: { id: dto.categoryId } });
      if (!category) throw new NotFoundException("Menu category not found");
    }
    if (dto.taxRateId) {
      const taxRate = await this.db.client.taxRate.findUnique({ where: { id: dto.taxRateId } });
      if (!taxRate) throw new NotFoundException("Tax rate not found");
    }

    const { modifierGroups, ...rest } = dto;
    await this.db.client.menuItem.update({ where: { id }, data: rest });

    if (modifierGroups) {
      await this.replaceModifierGroups(before.hotelId, id, modifierGroups);
    }

    const after = await this.findOne(id);
    await this.activityLog.record({ action: "update", entityType: "menu_item", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.menuItem.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "menu_item", entityId: id, before });
    return { id };
  }
}
