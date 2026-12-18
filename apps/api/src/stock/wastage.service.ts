import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { JournalService, BusinessDayService, ACCOUNT_CODES } from "../accounting";
import { StockLedgerService } from "./stock-ledger.service";
import { CreateWastageDto } from "./dto/create-wastage.dto";

@Injectable()
export class WastageService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly journal: JournalService,
    private readonly businessDay: BusinessDayService,
    private readonly stockLedger: StockLedgerService
  ) {}

  list() {
    return this.db.client.wastage.findMany({
      include: { store: true, item: true },
      orderBy: { recordedAt: "desc" },
    });
  }

  /** Posts one StockLedgerEntry (wastage, negative) and one GL entry (Dr Wastage Expense, Cr Inventory Asset), valued at the item's weighted-average cost. */
  async create(dto: CreateWastageDto, userId: string) {
    const store = await this.db.client.store.findUnique({ where: { id: dto.storeId } });
    if (!store) throw new NotFoundException("Store not found");
    const item = await this.db.client.item.findUnique({ where: { id: dto.itemId } });
    if (!item) throw new NotFoundException("Item not found");

    const unitCostPaise = await this.stockLedger.getWeightedAverageCostPaise(dto.itemId);
    const valuePaise = Math.round(unitCostPaise * dto.quantity);
    const businessDate = await this.businessDay.getCurrentDate();

    const wastage = await this.db.transaction(async (tx) => {
      const created = await tx.wastage.create({
        data: {
          hotelId: store.hotelId,
          storeId: dto.storeId,
          itemId: dto.itemId,
          quantity: dto.quantity,
          reasonNote: dto.reasonNote,
          recordedByUserId: userId,
        },
      });

      await this.stockLedger.post(tx, store.hotelId, {
        storeId: dto.storeId,
        itemId: dto.itemId,
        entryType: "wastage",
        quantity: -dto.quantity,
        referenceType: "wastage",
        referenceId: created.id,
      });

      if (valuePaise > 0) {
        await this.journal.post(tx, store.hotelId, {
          businessDate,
          description: `Wastage: ${item.name}`,
          sourceType: "wastage",
          sourceId: created.id,
          lines: [
            { accountCode: ACCOUNT_CODES.WASTAGE_EXPENSE, debitPaise: valuePaise },
            { accountCode: ACCOUNT_CODES.INVENTORY_ASSET, creditPaise: valuePaise },
          ],
        });
      }

      await this.activityLog.recordTx(tx, store.hotelId, {
        action: "create",
        entityType: "wastage",
        entityId: created.id,
        after: created,
        reason: dto.reasonNote,
      });

      return created;
    });

    return this.db.client.wastage.findUnique({ where: { id: wastage.id }, include: { store: true, item: true } });
  }
}
