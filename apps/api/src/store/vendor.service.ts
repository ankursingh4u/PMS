import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateVendorDto } from "./dto/create-vendor.dto";
import { UpdateVendorDto } from "./dto/update-vendor.dto";

@Injectable()
export class VendorService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.vendor.findMany({ orderBy: { name: "asc" } });
  }

  async findOne(id: string) {
    const vendor = await this.db.client.vendor.findUnique({ where: { id } });
    if (!vendor) throw new NotFoundException("Vendor not found");
    return vendor;
  }

  async create(dto: CreateVendorDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const vendor = await this.db.client.vendor.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "vendor", entityId: vendor.id, after: vendor });
    return vendor;
  }

  async update(id: string, dto: UpdateVendorDto) {
    const before = await this.findOne(id);
    const after = await this.db.client.vendor.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "vendor", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.findOne(id);
    await this.db.client.vendor.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "vendor", entityId: id, before });
    return { id };
  }
}
