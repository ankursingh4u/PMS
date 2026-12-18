import { CanActivate, ExecutionContext, Injectable, NotFoundException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ClsService } from "nestjs-cls";
import { prisma } from "@hotel-suite/db";
import { NO_TENANT_KEY } from "../common/decorators/no-tenant.decorator";

/**
 * Resolves the tenant from the request subdomain and makes hotelId available to
 * everything downstream via CLS. Runs first in the guard chain. Uses the raw
 * (non-tenant-scoped) prisma client to look up Hotel — Hotel has no hotel_id
 * column and isn't RLS-covered, so this is one of the few legitimate direct uses.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly cls: ClsService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const noTenant = this.reflector.getAllAndOverride<boolean>(NO_TENANT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (noTenant) return true;

    const request = context.switchToHttp().getRequest();
    const subdomain = this.resolveSubdomain(request);
    if (!subdomain) {
      throw new NotFoundException("No tenant specified");
    }

    const hotel = await prisma.hotel.findUnique({ where: { subdomain } });
    if (!hotel) {
      throw new NotFoundException(`No hotel found for subdomain "${subdomain}"`);
    }

    this.cls.set("hotelId", hotel.id);
    this.cls.set("hotel", hotel);
    return true;
  }

  /**
   * Real deployments resolve the subdomain from the Host header
   * (sunrise.ourapp.in -> "sunrise"). Localhost has no real subdomain, so local
   * dev falls back to an explicit header or query override.
   */
  private resolveSubdomain(request: any): string | null {
    const headerName = (process.env.TENANT_HEADER ?? "X-Tenant-Subdomain").toLowerCase();
    const headerValue = request.headers[headerName];
    if (headerValue) return String(headerValue);

    const queryValue = request.query?.tenant;
    if (queryValue) return String(queryValue);

    const host = String(request.hostname ?? "").split(":")[0];
    const parts = host.split(".");
    if (parts.length > 2) return parts[0];
    return null;
  }
}
