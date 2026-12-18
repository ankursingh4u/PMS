import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../../tenant/tenant-prisma.service";
import { ActivityLogService } from "../../activity-log/activity-log.service";
import { CreateRoomTypeDto } from "./dto/create-room-type.dto";
import { UpdateRoomTypeDto } from "./dto/update-room-type.dto";

@Injectable()
export class RoomTypeService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.roomType.findMany({ orderBy: { name: "asc" }, include: { taxRate: true } });
  }

  async create(dto: CreateRoomTypeDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const roomType = await this.db.client.roomType.create({ data: dto as any });
    await this.activityLog.record({
      action: "create",
      entityType: "room_type",
      entityId: roomType.id,
      after: roomType,
    });
    return roomType;
  }

  async update(id: string, dto: UpdateRoomTypeDto) {
    const before = await this.db.client.roomType.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Room type not found");
    const after = await this.db.client.roomType.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "room_type", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.db.client.roomType.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Room type not found");
    await this.db.client.roomType.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "room_type", entityId: id, before });
    return { id };
  }
}
