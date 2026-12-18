import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ClsService } from "nestjs-cls";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { REQUIRE_PERMISSION_KEY } from "../common/decorators/require-permission.decorator";
import { IS_PUBLIC_KEY } from "../common/decorators/public.decorator";
import { NO_TENANT_KEY } from "../common/decorators/no-tenant.decorator";

/**
 * Runs last in the guard chain. Loads the user's roles/grants via the
 * tenant-scoped client (RLS-bound to the current hotel), which also doubles as
 * the "is this user still active" check AuthGuard intentionally left to here.
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly cls: ClsService,
    private readonly db: TenantPrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const skip = this.reflector.getAllAndOverride<boolean>(NO_TENANT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const userId = this.cls.get<string>("userId");
    if (!userId) {
      throw new UnauthorizedException("Not authenticated");
    }

    const user = await this.db.client.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
        },
      },
    });

    if (!user || !user.active) {
      throw new UnauthorizedException("User is inactive or not found");
    }

    const requiredPermission = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()]
    );
    if (!requiredPermission) return true;

    const grantedKeys = new Set(
      user.userRoles.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.key))
    );
    if (!grantedKeys.has(requiredPermission)) {
      throw new ForbiddenException(`Missing permission: ${requiredPermission}`);
    }

    return true;
  }
}
