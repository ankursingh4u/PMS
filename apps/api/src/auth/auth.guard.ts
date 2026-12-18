import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { ClsService } from "nestjs-cls";
import { IS_PUBLIC_KEY } from "../common/decorators/public.decorator";
import { NO_TENANT_KEY } from "../common/decorators/no-tenant.decorator";

export interface AccessTokenPayload {
  sub: string;
  hotelId: string;
}

/**
 * Decodes the JWT and asserts its hotelId matches the hotel TenantGuard already
 * resolved from the subdomain — a token minted for one hotel must not
 * authenticate against another hotel's subdomain, even before RLS is in play.
 * Whether the user row itself is still active is checked downstream in
 * PermissionGuard, which already loads the user's roles from the DB.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly cls: ClsService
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

    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException("Missing access token");
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        secret: process.env.JWT_ACCESS_SECRET,
      });
    } catch {
      throw new UnauthorizedException("Invalid or expired access token");
    }

    const tenantHotelId = this.cls.get<string>("hotelId");
    if (payload.hotelId !== tenantHotelId) {
      throw new UnauthorizedException("Token does not match the current hotel");
    }

    this.cls.set("userId", payload.sub);
    request.user = { id: payload.sub, hotelId: payload.hotelId };
    return true;
  }

  private extractToken(request: any): string | null {
    const header = request.headers["authorization"];
    if (!header) return null;
    const [type, token] = String(header).split(" ");
    return type === "Bearer" && token ? token : null;
  }
}
