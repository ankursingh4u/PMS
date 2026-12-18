import { Injectable } from "@nestjs/common";
import { Prisma, StockEntryType } from "@hotel-suite/db";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";

export interface StockMove {
  storeId: string;
  itemId: string;
  entryType: StockEntryType;
  /** Signed — negative for anything leaving the store. */
  quantity: number;
  referenceType: string;
  referenceId: string;
}

/**
 * Stock-on-hand for (storeId, itemId) is always SUM(quantity) over
 * StockLedgerEntry — never cached, matching this codebase's established
 * "balance is always computed fresh" principle (see
 * FolioService.getFolioBalance), deliberately diverging from Kamra's
 * cached-balance-plus-ledger approach. post()/postMany() take the raw
 * transaction client, same reasoning as JournalService.post.
 */
@Injectable()
export class StockLedgerService {
  constructor(private readonly db: TenantPrismaService) {}

  async post(tx: Prisma.TransactionClient, hotelId: string, move: StockMove) {
    return tx.stockLedgerEntry.create({
      data: {
        hotelId,
        storeId: move.storeId,
        itemId: move.itemId,
        entryType: move.entryType,
        quantity: move.quantity,
        referenceType: move.referenceType,
        referenceId: move.referenceId,
      },
    });
  }

  async postMany(tx: Prisma.TransactionClient, hotelId: string, moves: StockMove[]) {
    if (!moves.length) return;
    await tx.stockLedgerEntry.createMany({
      data: moves.map((move) => ({
        hotelId,
        storeId: move.storeId,
        itemId: move.itemId,
        entryType: move.entryType,
        quantity: move.quantity,
        referenceType: move.referenceType,
        referenceId: move.referenceId,
      })),
    });
  }

  /** Current on-hand for one item in one store. */
  async getOnHand(storeId: string, itemId: string): Promise<number> {
    const agg = await this.db.client.stockLedgerEntry.aggregate({
      where: { storeId, itemId },
      _sum: { quantity: true },
    });
    return Number(agg._sum.quantity ?? 0);
  }

  /** On-hand for every item that has at least one ledger entry in a store. */
  async getOnHandByStore(storeId: string) {
    const grouped = await this.db.client.stockLedgerEntry.groupBy({
      by: ["itemId"],
      where: { storeId },
      _sum: { quantity: true },
    });
    return grouped.map((g) => ({ itemId: g.itemId, onHand: Number(g._sum.quantity ?? 0) }));
  }

  /** Lifetime weighted-average unit cost from goods-receipt history — used to value wastage and recipe-driven COGS. */
  async getWeightedAverageCostPaise(itemId: string): Promise<number> {
    const lines = await this.db.client.goodsReceiptLine.findMany({
      where: { itemId },
      select: { pricePaise: true, quantity: true },
    });
    if (!lines.length) return 0;
    let totalCost = 0;
    let totalQty = 0;
    for (const line of lines) {
      const qty = Number(line.quantity);
      totalCost += line.pricePaise * qty;
      totalQty += qty;
    }
    return totalQty > 0 ? Math.round(totalCost / totalQty) : 0;
  }
}
