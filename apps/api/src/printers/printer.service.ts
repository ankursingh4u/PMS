import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreatePrinterDto } from "./dto/create-printer.dto";
import { UpdatePrinterDto } from "./dto/update-printer.dto";

@Injectable()
export class PrinterService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.printer.findMany({ orderBy: { name: "asc" } });
  }

  async findOne(id: string) {
    const printer = await this.db.client.printer.findUnique({ where: { id } });
    if (!printer) throw new NotFoundException("Printer not found");
    return printer;
  }

  async create(dto: CreatePrinterDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const printer = await this.db.client.printer.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "printer", entityId: printer.id, after: printer });
    return printer;
  }

  async update(id: string, dto: UpdatePrinterDto) {
    const before = await this.findOne(id);
    const after = await this.db.client.printer.update({ where: { id }, data: dto as any });
    await this.activityLog.record({ action: "update", entityType: "printer", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.printer.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "printer", entityId: id, before });
    return { id };
  }
}
