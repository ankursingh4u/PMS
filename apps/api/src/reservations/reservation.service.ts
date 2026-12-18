import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { maskId } from "@hotel-suite/shared";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateReservationDto } from "./dto/create-reservation.dto";
import { AssignRoomDto } from "./dto/assign-room.dto";
import { CheckInDto } from "./dto/check-in.dto";
import { ReasonNoteDto } from "./dto/reason-note.dto";

const ACTIVE_STATUSES = ["confirmed", "checked_in"] as const;

function enumerateNights(checkIn: Date, checkOut: Date): Date[] {
  const nights: Date[] = [];
  const cursor = new Date(checkIn);
  while (cursor < checkOut) {
    nights.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return nights;
}

const INCLUDE = {
  guest: true,
  roomType: true,
  room: { include: { floor: true } },
  nights: { orderBy: { stayDate: "asc" as const } },
  occupants: true,
  folio: true,
};

/** Guest/occupant idNumber is sensitive PII — mask it the same way GuestService does, everywhere it's nested. */
function masked<T extends { guest: { idNumber: string | null }; occupants: { idNumber: string | null }[] }>(
  reservation: T
) {
  return {
    ...reservation,
    guest: { ...reservation.guest, idNumber: maskId(reservation.guest.idNumber) },
    occupants: reservation.occupants.map((o) => ({ ...o, idNumber: maskId(o.idNumber) })),
  };
}

@Injectable()
export class ReservationService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  async list(status?: string) {
    const reservations = await this.db.client.reservation.findMany({
      where: status ? { status: status as any } : undefined,
      include: INCLUDE,
      orderBy: { checkIn: "desc" },
    });
    return reservations.map(masked);
  }

  async findOne(id: string) {
    const reservation = await this.db.client.reservation.findUnique({ where: { id }, include: INCLUDE });
    if (!reservation) throw new NotFoundException("Reservation not found");
    return masked(reservation);
  }

  /** No other confirmed/checked_in reservation may overlap this room + date range. */
  private async assertRoomAvailable(
    roomId: string,
    checkIn: Date,
    checkOut: Date,
    excludeReservationId?: string
  ) {
    const clash = await this.db.client.reservation.findFirst({
      where: {
        roomId,
        status: { in: [...ACTIVE_STATUSES] },
        id: excludeReservationId ? { not: excludeReservationId } : undefined,
        checkIn: { lt: checkOut },
        checkOut: { gt: checkIn },
      },
    });
    if (clash) {
      throw new ConflictException("Room is already booked for an overlapping date range");
    }
  }

  async create(dto: CreateReservationDto) {
    const checkIn = new Date(dto.checkIn);
    const checkOut = new Date(dto.checkOut);
    if (!(checkOut > checkIn)) {
      throw new BadRequestException("checkOut must be after checkIn");
    }

    const roomType = await this.db.client.roomType.findUnique({
      where: { id: dto.roomTypeId },
      include: { taxRate: true },
    });
    if (!roomType) throw new NotFoundException("Room type not found");

    // Postgres validates FK integrity with elevated privilege, bypassing RLS —
    // so a cross-tenant guestId would otherwise insert successfully. Reading
    // it back through the tenant-scoped client is what actually enforces
    // "this guest belongs to this hotel" here.
    const guest = await this.db.client.guest.findUnique({ where: { id: dto.guestId } });
    if (!guest) throw new NotFoundException("Guest not found");

    const nights = enumerateNights(checkIn, checkOut);

    const reservation = await this.db.transaction(async (tx) => {
      const hotelId = roomType.hotelId;

      const created = await tx.reservation.create({
        data: {
          hotelId,
          guestId: dto.guestId,
          roomTypeId: dto.roomTypeId,
          checkIn,
          checkOut,
          adults: dto.adults ?? 1,
          children: dto.children ?? 0,
          // Booking through this endpoint is a commitment, not a tentative
          // enquiry (we don't build an enquiry workflow in Phase 2) — this
          // also matches the "under 2 minutes" walk-in flow, which needs to
          // check in immediately without a separate confirm step.
          status: "confirmed",
        },
      });

      await tx.reservationNight.createMany({
        data: nights.map((stayDate) => ({
          hotelId,
          reservationId: created.id,
          roomTypeId: dto.roomTypeId,
          stayDate,
          ratePaise: roomType.basePrice,
          taxRatePercentSnapshot: roomType.taxRate?.ratePercent ?? null,
        })),
      });

      if (dto.occupants?.length) {
        await tx.stayOccupant.createMany({
          data: dto.occupants.map((o) => ({
            hotelId,
            reservationId: created.id,
            name: o.name,
            idType: o.idType,
            idNumber: o.idNumber,
            idExpiry: o.idExpiry ? new Date(o.idExpiry) : undefined,
          })),
        });
      }

      await tx.folio.create({
        data: { hotelId, reservationId: created.id, guestId: dto.guestId },
      });

      await this.activityLog.recordTx(tx, hotelId, {
        action: "create",
        entityType: "reservation",
        entityId: created.id,
        after: created,
      });

      return created;
    });

    return this.findOne(reservation.id);
  }

  async assignRoom(id: string, dto: AssignRoomDto) {
    const reservation = await this.findOne(id);
    if (!ACTIVE_STATUSES.includes(reservation.status as any)) {
      throw new BadRequestException(`Cannot assign a room to a ${reservation.status} reservation`);
    }

    const room = await this.db.client.room.findUnique({ where: { id: dto.roomId } });
    if (!room) throw new NotFoundException("Room not found");
    if (room.roomTypeId !== reservation.roomTypeId) {
      throw new BadRequestException("Room does not match the reservation's room type");
    }

    await this.assertRoomAvailable(dto.roomId, reservation.checkIn, reservation.checkOut, id);

    const before = reservation;
    const after = await this.db.client.reservation.update({
      where: { id },
      data: { roomId: dto.roomId },
    });
    await this.activityLog.record({
      action: "assign_room",
      entityType: "reservation",
      entityId: id,
      before: { roomId: before.roomId },
      after: { roomId: after.roomId },
    });
    return this.findOne(id);
  }

  async checkIn(id: string, dto: CheckInDto) {
    const reservation = await this.findOne(id);
    if (reservation.status !== "confirmed") {
      throw new BadRequestException(`Cannot check in a ${reservation.status} reservation`);
    }

    let roomId = reservation.roomId;
    if (!roomId) {
      if (!dto.roomId) {
        throw new BadRequestException("A room must be assigned before check-in");
      }
      await this.assignRoom(id, { roomId: dto.roomId });
      roomId = dto.roomId;
    }

    await this.db.transaction(async (tx) => {
      const after = await tx.reservation.update({
        where: { id },
        data: { status: "checked_in" },
      });
      await tx.room.update({
        where: { id: roomId! },
        data: { housekeepingStatus: "occupied" },
      });
      // activity_log write via tx too — not this.activityLog.record(), which
      // would use a separate connection and could see pre-commit state.
      await this.activityLog.recordTx(tx, reservation.hotelId, {
        action: "check_in",
        entityType: "reservation",
        entityId: id,
        before: { status: reservation.status },
        after: { status: after.status },
      });
    });
    // findOne() reads via the outer, non-transactional client — must run
    // after the transaction above has committed, not from inside its
    // callback (a nested call through a different connection there would
    // compete for the same limited pool as the still-open transaction).
    return this.findOne(id);
  }

  async cancel(id: string, dto: ReasonNoteDto) {
    const reservation = await this.findOne(id);
    if (!ACTIVE_STATUSES.includes(reservation.status as any) || reservation.status === "checked_in") {
      throw new BadRequestException(`Cannot cancel a ${reservation.status} reservation`);
    }
    const after = await this.db.client.reservation.update({ where: { id }, data: { status: "cancelled" } });
    await this.activityLog.record({
      action: "cancel",
      entityType: "reservation",
      entityId: id,
      before: { status: reservation.status },
      after: { status: after.status },
      reason: dto.reason,
    });
    return this.findOne(id);
  }

  async noShow(id: string, dto: ReasonNoteDto) {
    const reservation = await this.findOne(id);
    if (reservation.status !== "confirmed") {
      throw new BadRequestException(`Cannot mark a ${reservation.status} reservation as no-show`);
    }
    const after = await this.db.client.reservation.update({ where: { id }, data: { status: "no_show" } });
    await this.activityLog.record({
      action: "no_show",
      entityType: "reservation",
      entityId: id,
      before: { status: reservation.status },
      after: { status: after.status },
      reason: dto.reason,
    });
    return this.findOne(id);
  }
}
