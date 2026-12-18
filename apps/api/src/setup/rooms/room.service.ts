import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../../tenant/tenant-prisma.service";
import { ActivityLogService } from "../../activity-log/activity-log.service";
import { CreateRoomDto } from "./dto/create-room.dto";
import { UpdateRoomDto } from "./dto/update-room.dto";

@Injectable()
export class RoomService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.room.findMany({
      orderBy: [{ floor: { sortOrder: "asc" } }, { roomNumber: "asc" }],
      include: { roomType: true, floor: true },
    });
  }

  async create(dto: CreateRoomDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const room = await this.db.client.room.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "room", entityId: room.id, after: room });
    return room;
  }

  async update(id: string, dto: UpdateRoomDto) {
    const before = await this.db.client.room.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Room not found");
    const after = await this.db.client.room.update({ where: { id }, data: dto });
    await this.activityLog.record({ action: "update", entityType: "room", entityId: id, before, after });
    return after;
  }

  async remove(id: string) {
    const before = await this.db.client.room.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Room not found");
    await this.db.client.room.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "room", entityId: id, before });
    return { id };
  }
}
