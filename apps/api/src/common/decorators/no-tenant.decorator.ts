import { SetMetadata } from "@nestjs/common";

export const NO_TENANT_KEY = "noTenant";

/** Route has no hotel context at all (e.g. /health) — skips tenant, auth and permission guards. */
export const NoTenant = () => SetMetadata(NO_TENANT_KEY, true);
