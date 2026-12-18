import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { StockLedgerService } from "./stock-ledger.service";
import { CreateStockIssueDto } from "./dto/create-stock-issue.dto";

@Injectable()
export class StockIssueService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly stockLedger: StockLedgerService
  ) {}

  list() {
    return this.db.client.stockIssue.findMany({
      include: { fromStore: true, toStore: true, lines: { include: { item: true } } },
      orderBy: { issuedAt: "desc" },
    });
  }

  /**
   * toStoreId null means issued out of the system entirely (e.g. housekeeping
   * use) — posts a single `issue` ledger entry per line. A destination store
   * posts a transfer_out/transfer_in pair instead; inventory stays inventory,
   * so neither path posts a GL entry (unlike wastage and recipe consumption,
   * which do have a P&L impact).
   */
  async create(dto: CreateStockIssueDto, userId: string) {
    const fromStore = await this.db.client.store.findUnique({ where: { id: dto.fromStoreId } });
    if (!fromStore) throw new NotFoundException("Source store not found");
    if (dto.toStoreId) {
      const toStore = await this.db.client.store.findUnique({ where: { id: dto.toStoreId } });
      if (!toStore) throw new NotFoundException("Destination store not found");
    }
    for (const line of dto.lines) {
      const item = await this.db.client.item.findUnique({ where: { id: line.itemId } });
      if (!item) throw new NotFoundException(`Item ${line.itemId} not found`);
    }

    const issue = await this.db.transaction(async (tx) => {
      const created = await tx.stockIssue.create({
        data: {
          hotelId: fromStore.hotelId,
          fromStoreId: dto.fromStoreId,
          toStoreId: dto.toStoreId,
          reasonNote: dto.reasonNote,
          issuedByUserId: userId,
        },
      });

      await tx.stockIssueLine.createMany({
        data: dto.lines.map((l) => ({
          hotelId: fromStore.hotelId,
          stockIssueId: created.id,
          itemId: l.itemId,
          quantity: l.quantity,
        })),
      });

      const outEntryType = dto.toStoreId ? ("transfer_out" as const) : ("issue" as const);
      const outMoves = dto.lines.map((l) => ({
        storeId: dto.fromStoreId,
        itemId: l.itemId,
        entryType: outEntryType,
        quantity: -l.quantity,
        referenceType: "stock_issue",
        referenceId: created.id,
      }));
      await this.stockLedger.postMany(tx, fromStore.hotelId, outMoves);

      if (dto.toStoreId) {
        const inMoves = dto.lines.map((l) => ({
          storeId: dto.toStoreId!,
          itemId: l.itemId,
          entryType: "transfer_in" as const,
          quantity: l.quantity,
          referenceType: "stock_issue",
          referenceId: created.id,
        }));
        await this.stockLedger.postMany(tx, fromStore.hotelId, inMoves);
      }

      await this.activityLog.recordTx(tx, fromStore.hotelId, {
        action: "create",
        entityType: "stock_issue",
        entityId: created.id,
        after: created,
      });

      return created;
    });

    return this.db.client.stockIssue.findUnique({
      where: { id: issue.id },
      include: { fromStore: true, toStore: true, lines: { include: { item: true } } },
    });
  }
}
