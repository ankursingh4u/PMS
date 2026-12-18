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

  /** Today screen: each occupied room's active stay (guest name, checkout date), grouped by floor. */
  async board() {
    const rooms = await this.db.client.room.findMany({
      orderBy: [{ floor: { sortOrder: "asc" } }, { roomNumber: "asc" }],
      include: {
        roomType: true,
        floor: true,
        reservations: {
          where: { status: "checked_in" },
          include: { guest: true, folio: true },
          take: 1,
        },
      },
    });
    return rooms.map(({ reservations, ...room }) => {
      const stay = reservations[0];
      return {
        ...room,
        activeStay: stay
          ? {
              reservationId: stay.id,
              guestName: stay.guest.name,
              checkOut: stay.checkOut,
              folioId: stay.folio?.id ?? null,
            }
          : null,
      };
    });
  }

  /**
   * Postgres validates FK integrity with elevated privilege, bypassing RLS —
   * so a cross-tenant roomTypeId/floorId would otherwise insert successfully.
   * Reading each back through the tenant-scoped client is what actually
   * enforces "this belongs to this hotel" here.
   */
  private async assertOwned(roomTypeId: string, floorId?: string | null) {
    const roomType = await this.db.client.roomType.findUnique({ where: { id: roomTypeId } });
    if (!roomType) throw new NotFoundException("Room type not found");
    if (floorId) {
      const floor = await this.db.client.floor.findUnique({ where: { id: floorId } });
      if (!floor) throw new NotFoundException("Floor not found");
    }
  }

  async create(dto: CreateRoomDto) {
    await this.assertOwned(dto.roomTypeId, dto.floorId);
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const room = await this.db.client.room.create({ data: dto as any });
    await this.activityLog.record({ action: "create", entityType: "room", entityId: room.id, after: room });
    return room;
  }

  async update(id: string, dto: UpdateRoomDto) {
    const before = await this.db.client.room.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Room not found");
    if (dto.roomTypeId || dto.floorId) {
      await this.assertOwned(dto.roomTypeId ?? before.roomTypeId, dto.floorId);
    }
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
