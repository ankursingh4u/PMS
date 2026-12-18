import { CanActivate, ExecutionContext, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { ClsService } from "nestjs-cls";
import { prisma } from "@hotel-suite/db";

/**
 * The print bridge is a service-to-service client, not a logged-in user — it
 * authenticates with a shared key (PRINT_BRIDGE_API_KEY) instead of a JWT, and
 * still needs X-Tenant-Subdomain to resolve which hotel's queue it's polling
 * (a bridge process typically serves one hotel's LAN). Routes using this
 * guard carry @NoTenant() to skip the normal tenant/auth/permission guards.
 */
@Injectable()
export class PrintBridgeGuard implements CanActivate {
  constructor(private readonly cls: ClsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const key = request.headers["x-print-bridge-key"];
    if (!key || key !== process.env.PRINT_BRIDGE_API_KEY) {
      throw new UnauthorizedException("Invalid or missing print bridge key");
    }

    const subdomain = request.headers["x-tenant-subdomain"];
    if (!subdomain) throw new UnauthorizedException("Missing X-Tenant-Subdomain");

    const hotel = await prisma.hotel.findUnique({ where: { subdomain: String(subdomain) } });
    if (!hotel) throw new NotFoundException(`No hotel found for subdomain "${subdomain}"`);

    this.cls.set("hotelId", hotel.id);
    return true;
  }
}
