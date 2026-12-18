import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { ClsService } from "nestjs-cls";
import { QrTokenService } from "./qr-token.service";

/**
 * Guest-facing QR-ordering routes have no login and no X-Tenant-Subdomain
 * header — the signed token itself carries the tenant (and outlet/table/room)
 * context instead. Routes using this guard carry @NoTenant() to skip the
 * normal tenant/auth/permission guards.
 */
@Injectable()
export class QrTokenGuard implements CanActivate {
  constructor(
    private readonly qrTokens: QrTokenService,
    private readonly cls: ClsService
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const token = request.query?.token ?? request.body?.token;
    if (!token) throw new UnauthorizedException("Missing QR token");

    const payload = this.qrTokens.verify(String(token));
    this.cls.set("hotelId", payload.hotelId);
    request.qrPayload = payload;
    return true;
  }
}
