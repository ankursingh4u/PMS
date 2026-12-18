import { Injectable, NotFoundException } from "@nestjs/common";
import { maskId } from "@hotel-suite/shared";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateGuestDto } from "./dto/create-guest.dto";
import { UpdateGuestDto } from "./dto/update-guest.dto";

function masked<T extends { idNumber: string | null }>(guest: T) {
  return { ...guest, idNumber: maskId(guest.idNumber) };
}

@Injectable()
export class GuestService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  async list() {
    const guests = await this.db.client.guest.findMany({ orderBy: { name: "asc" } });
    return guests.map(masked);
  }

  /** Full, unmasked idNumber — only called from a route behind guest.view_full_id. */
  async findOneFull(id: string) {
    const guest = await this.db.client.guest.findUnique({ where: { id } });
    if (!guest) throw new NotFoundException("Guest not found");
    return guest;
  }

  async findOneMasked(id: string) {
    const guest = await this.findOneFull(id);
    return masked(guest);
  }

  async create(dto: CreateGuestDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const guest = await this.db.client.guest.create({
      data: { ...dto, idExpiry: dto.idExpiry ? new Date(dto.idExpiry) : undefined } as any,
    });
    await this.activityLog.record({
      action: "create",
      entityType: "guest",
      entityId: guest.id,
      after: masked(guest),
    });
    return masked(guest);
  }

  async update(id: string, dto: UpdateGuestDto) {
    const before = await this.findOneFull(id);
    const after = await this.db.client.guest.update({
      where: { id },
      data: { ...dto, idExpiry: dto.idExpiry ? new Date(dto.idExpiry) : undefined },
    });
    await this.activityLog.record({
      action: "update",
      entityType: "guest",
      entityId: id,
      before: masked(before),
      after: masked(after),
    });
    return masked(after);
  }
}
