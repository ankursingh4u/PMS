import { config } from "dotenv";
import { resolve } from "node:path";

/**
 * Must be the very first import in main.ts. Side-effect module so its body
 * (loading the root .env) runs before anything else is required — in
 * particular before ./app.module, which transitively constructs the Prisma
 * client in @hotel-suite/db and would otherwise read RUNTIME_DATABASE_URL
 * before it's set.
 */
config({ path: resolve(__dirname, "../../../.env") });
