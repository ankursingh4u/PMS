import { BadRequestException, Body, Controller, Get, Post, Query, Req } from "@nestjs/common";
import { RequirePermission } from "../common/decorators/require-permission.decorator";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { StockLedgerService } from "./stock-ledger.service";
import { StockIssueService } from "./stock-issue.service";
import { WastageService } from "./wastage.service";
import { CreateStockIssueDto } from "./dto/create-stock-issue.dto";
import { CreateWastageDto } from "./dto/create-wastage.dto";

@Controller("stock")
@RequirePermission("stock.manage")
export class StockController {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly stockLedger: StockLedgerService,
    private readonly stockIssues: StockIssueService,
    private readonly wastages: WastageService
  ) {}

  @Get()
  async onHand(@Query("storeId") storeId?: string) {
    if (!storeId) throw new BadRequestException("storeId is required");
    const [rows, items] = await Promise.all([
      this.stockLedger.getOnHandByStore(storeId),
      this.db.client.item.findMany(),
    ]);
    const itemsById = new Map(items.map((i) => [i.id, i]));
    return rows.map((r) => ({
      itemId: r.itemId,
      itemName: itemsById.get(r.itemId)?.name ?? "—",
      unit: itemsById.get(r.itemId)?.unit ?? "",
      onHand: r.onHand,
    }));
  }

  @Get("issues")
  listIssues() {
    return this.stockIssues.list();
  }

  @Post("issues")
  createIssue(@Body() dto: CreateStockIssueDto, @Req() req: any) {
    return this.stockIssues.create(dto, req.user.id);
  }

  @Get("wastage")
  listWastage() {
    return this.wastages.list();
  }

  @Post("wastage")
  createWastage(@Body() dto: CreateWastageDto, @Req() req: any) {
    return this.wastages.create(dto, req.user.id);
  }
}
