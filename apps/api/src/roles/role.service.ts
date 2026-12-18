import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { ActivityLogService } from "../activity-log/activity-log.service";
import { CreateRoleDto } from "./dto/create-role.dto";
import { UpdateRoleDto } from "./dto/update-role.dto";

const WITH_PERMISSIONS = {
  rolePermissions: { select: { permission: { select: { id: true, key: true, label: true, module: true } } } },
} as const;

@Injectable()
export class RoleService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly activityLog: ActivityLogService
  ) {}

  list() {
    return this.db.client.role.findMany({ orderBy: { name: "asc" }, include: WITH_PERMISSIONS });
  }

  /** The global catalog, for role-editing checkboxes. */
  listPermissions() {
    return this.db.client.permission.findMany({ orderBy: [{ module: "asc" }, { key: "asc" }] });
  }

  async create(dto: CreateRoleDto) {
    // hotelId is injected by TenantPrismaService's extension at runtime.
    const role = await this.db.client.role.create({ data: { name: dto.name } as any });
    if (dto.permissionKeys?.length) {
      await this.setPermissions(role.id, dto.permissionKeys);
    }
    await this.activityLog.record({ action: "create", entityType: "role", entityId: role.id, after: role });
    return this.findWithPermissions(role.id);
  }

  async update(id: string, dto: UpdateRoleDto) {
    const before = await this.db.client.role.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Role not found");

    const after = dto.name ? await this.db.client.role.update({ where: { id }, data: { name: dto.name } }) : before;
    if (dto.permissionKeys) {
      await this.setPermissions(id, dto.permissionKeys);
    }

    await this.activityLog.record({ action: "update", entityType: "role", entityId: id, before, after });
    return this.findWithPermissions(id);
  }

  async remove(id: string) {
    const before = await this.db.client.role.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Role not found");
    if (before.isSystem) {
      throw new ForbiddenException("System default roles cannot be deleted");
    }
    await this.db.client.role.delete({ where: { id } });
    await this.activityLog.record({ action: "delete", entityType: "role", entityId: id, before });
    return { id };
  }

  private findWithPermissions(id: string) {
    return this.db.client.role.findUnique({ where: { id }, include: WITH_PERMISSIONS });
  }

  private async setPermissions(roleId: string, permissionKeys: string[]) {
    await this.db.client.rolePermission.deleteMany({ where: { roleId } });
    if (!permissionKeys.length) return;

    const permissions = await this.db.client.permission.findMany({
      where: { key: { in: permissionKeys } },
    });
    // hotelId is injected per-row by TenantPrismaService's extension at runtime.
    await this.db.client.rolePermission.createMany({
      data: permissions.map((p) => ({ roleId, permissionId: p.id })) as any,
    });
  }
}
