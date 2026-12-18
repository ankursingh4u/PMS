import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { UpdateRecipeDto } from "./dto/update-recipe.dto";

@Injectable()
export class RecipeLineService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  async list(menuItemId: string) {
    const menuItem = await this.db.client.menuItem.findUnique({ where: { id: menuItemId } });
    if (!menuItem) throw new NotFoundException("Menu item not found");
    return this.db.client.recipeLine.findMany({ where: { menuItemId }, include: { item: true } });
  }

  /** Replaces all recipe lines wholesale — catalog setup data, not transactional, same pattern as Phase 3's ModifierGroup replace. */
  async replace(menuItemId: string, dto: UpdateRecipeDto) {
    const menuItem = await this.db.client.menuItem.findUnique({ where: { id: menuItemId } });
    if (!menuItem) throw new NotFoundException("Menu item not found");
    for (const line of dto.lines) {
      const item = await this.db.client.item.findUnique({ where: { id: line.itemId } });
      if (!item) throw new NotFoundException(`Item ${line.itemId} not found`);
    }

    await this.db.transaction(async (tx) => {
      await tx.recipeLine.deleteMany({ where: { menuItemId } });
      if (dto.lines.length) {
        await tx.recipeLine.createMany({
          data: dto.lines.map((l) => ({
            hotelId: menuItem.hotelId,
            menuItemId,
            itemId: l.itemId,
            quantityPerServing: l.quantityPerServing,
          })),
        });
      }
      await this.activityLog.recordTx(tx, menuItem.hotelId, {
        action: "update",
        entityType: "recipe",
        entityId: menuItemId,
        after: { lineCount: dto.lines.length },
      });
    });

    return this.list(menuItemId);
  }
}
