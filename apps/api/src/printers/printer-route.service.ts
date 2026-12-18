import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreatePrinterRouteDto } from "./dto/create-printer-route.dto";
import { UpdatePrinterRouteDto } from "./dto/update-printer-route.dto";

@Injectable()
export class PrinterRouteService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list(outletId?: string) {
    return this.db.client.printerRoute.findMany({
      where: outletId ? { outletId } : undefined,
      include: { printer: true, fallbackPrinter: true },
    });
  }

  async findOne(id: string) {
    const route = await this.db.client.printerRoute.findUnique({ where: { id } });
    if (!route) throw new NotFoundException("Printer route not found");
    return route;
  }

  private async assertPrintersOwned(printerId: string, fallbackPrinterId?: string) {
    const printer = await this.db.client.printer.findUnique({ where: { id: printerId } });
    if (!printer) throw new NotFoundException("Printer not found");
    if (fallbackPrinterId) {
      const fallback = await this.db.client.printer.findUnique({ where: { id: fallbackPrinterId } });
      if (!fallback) throw new NotFoundException("Fallback printer not found");
    }
  }

  async create(dto: CreatePrinterRouteDto) {
    const outlet = await this.db.client.outlet.findUnique({ where: { id: dto.outletId } });
    if (!outlet) throw new NotFoundException("Outlet not found");
    await this.assertPrintersOwned(dto.printerId, dto.fallbackPrinterId);

    // hotelId is injected by TenantPrismaService's extension at runtime.
    const route = await this.db.client.printerRoute.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "printer_route", entityId: route.id, after: route });
    return route;
  }

  async update(id: string, dto: UpdatePrinterRouteDto) {
    const before = await this.findOne(id);
    if (dto.printerId || dto.fallbackPrinterId) {
      await this.assertPrintersOwned(dto.printerId ?? before.printerId, dto.fallbackPrinterId);
    }
    const after = await this.db.client.printerRoute.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "printer_route", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.printerRoute.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "printer_route", entityId: id, before });
    return { id };
  }
}
