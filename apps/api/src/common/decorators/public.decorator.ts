import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "isPublic";

/** Route needs a tenant (subdomain) but not a logged-in user — e.g. login, PIN login. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
