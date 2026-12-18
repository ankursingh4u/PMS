import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";

const SAFE_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  active: true,
  mustResetPin: true,
  createdAt: true,
  userRoles: { select: { role: { select: { id: true, name: true } } } },
} as const;

@Injectable()
export class UserService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.user.findMany({ orderBy: { name: "asc" }, select: SAFE_SELECT });
  }

  async create(dto: CreateUserDto) {
    const { password, pin, roleIds, ...rest } = dto;
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const user = await this.db.client.user.create({
      data: {
        ...rest,
        passwordHash: password ? await bcrypt.hash(password, 10) : null,
        pinHash: pin ? await bcrypt.hash(pin, 10) : null,
      } as any,
    });

    if (roleIds?.length) {
      await this.setRoles(user.id, roleIds);
    }

    await this.activityLog.record({
      action: "create",
      entityType: "user",
      entityId: user.id,
      after: { ...user, passwordHash: undefined, pinHash: undefined },
    });
    return this.findSafe(user.id);
  }

  async update(id: string, dto: UpdateUserDto) {
    const before = await this.db.client.user.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("User not found");

    const { password, pin, roleIds, ...rest } = dto;
    const after = await this.db.client.user.update({
      where: { id },
      data: {
        ...rest,
        ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
        ...(pin ? { pinHash: await bcrypt.hash(pin, 10), pinAttempts: 0, pinLockedUntil: null } : {}),
      },
    });

    if (roleIds) {
      await this.setRoles(id, roleIds);
    }

    await this.activityLog.record({
      action: "update",
      entityType: "user",
      entityId: id,
      before: { ...before, passwordHash: undefined, pinHash: undefined },
      after: { ...after, passwordHash: undefined, pinHash: undefined },
    });
    return this.findSafe(id);
  }

  /** Soft delete: deactivates rather than removing, to keep activity_log/userRole history intact. */
  async remove(id: string) {
    const before = await this.db.client.user.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("User not found");
    await this.db.client.user.update({ where: { id }, data: { active: false } });
    await this.activityLog.record({ action: "deactivate", entityType: "user", entityId: id, before });
    return { id };
  }

  private findSafe(id: string) {
    return this.db.client.user.findUnique({ where: { id }, select: SAFE_SELECT });
  }

  private async setRoles(userId: string, roleIds: string[]) {
    if (roleIds.length) {
      // Postgres validates FK integrity with elevated privilege, bypassing
      // RLS — so a cross-tenant roleId would otherwise insert successfully.
      // Confirming the count matches is what actually enforces "these roles
      // belong to this hotel" here.
      const owned = await this.db.client.role.findMany({ where: { id: { in: roleIds } } });
      if (owned.length !== roleIds.length) {
        throw new BadRequestException("One or more roles were not found");
      }
    }

    await this.db.client.userRole.deleteMany({ where: { userId } });
    if (roleIds.length) {
      // hotelId is injected per-row by TenantPrismaService's extension at runtime.
      await this.db.client.userRole.createMany({
        data: roleIds.map((roleId) => ({ userId, roleId })) as any,
      });
    }
  }
}
