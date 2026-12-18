import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { QrTokenService } from "../qr/qr-token.service";
import { CreateDiningTableDto } from "./dto/create-dining-table.dto";
import { UpdateDiningTableDto } from "./dto/update-dining-table.dto";

@Injectable()
export class DiningTableService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly qrTokens: QrTokenService
  ) {}

  list(outletId?: string) {
    return this.db.client.diningTable.findMany({
      where: outletId ? { outletId } : undefined,
      include: { outlet: true },
      orderBy: { label: "asc" },
    });
  }

  async findOne(id: string) {
    const table = await this.db.client.diningTable.findUnique({ where: { id } });
    if (!table) throw new NotFoundException("Table not found");
    return table;
  }

  async create(outletId: string, dto: CreateDiningTableDto) {
    // Tenant-scoped read is what actually enforces "this outlet belongs to this hotel".
    const outlet = await this.db.client.outlet.findUnique({ where: { id: outletId } });
    if (!outlet) throw new NotFoundException("Outlet not found");

    // hotelId is injected by TenantPrismaService's extension at runtime.
    const table = await this.db.client.diningTable.create({ data: { ...dto, outletId } as any });
    await this.activityLog.record({ action: "create", entityType: "dining_table", entityId: table.id, after: table });
    return table;
  }

  async update(id: string, dto: UpdateDiningTableDto) {
    const before = await this.findOne(id);
    const after = await this.db.client.diningTable.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "dining_table", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.diningTable.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "dining_table", entityId: id, before });
    return { id };
  }

  /** Signed, no-login ordering link for this table's QR code. */
  async generateQr(id: string) {
    const table = await this.findOne(id);
    const token = this.qrTokens.sign({
      hotelId: table.hotelId,
      outletId: table.outletId,
      type: "table",
      tableId: table.id,
    });
    const base = process.env.WEB_BASE_URL ?? "http://localhost:5173";
    return { token, url: `${base}/order/${token}` };
  }
}
