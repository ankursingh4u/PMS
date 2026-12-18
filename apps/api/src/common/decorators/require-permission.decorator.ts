import { SetMetadata } from "@nestjs/common";

export const REQUIRE_PERMISSION_KEY = "requirePermission";

/** e.g. @RequirePermission("room.manage") — checked against the user's roles' grants. */
export const RequirePermission = (key: string) => SetMetadata(REQUIRE_PERMISSION_KEY, key);
