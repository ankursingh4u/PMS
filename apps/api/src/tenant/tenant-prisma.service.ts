import { Injectable } from "@nestjs/common";
import { ClsService } from "nestjs-cls";
import { prisma, Prisma } from "@hotel-suite/db";

/** The only models with no hotel_id column — never auto-stamped, never RLS-covered. */
const NON_TENANT_MODELS = new Set(["Hotel", "Permission"]);

/**
 * The reusable primitive every feature service injects instead of the raw
 * prisma client. `client` wraps each call in a 2-statement batch transaction
 * (SET the RLS session var, then the query) so the connection is held only for
 * that single call, not the whole request. `transaction()` is for genuine
 * multi-statement business transactions (checkout, night audit).
 */
@Injectable()
export class TenantPrismaService {
  constructor(private readonly cls: ClsService) {}

  private requireHotelId(): string {
    const hotelId = this.cls.get<string>("hotelId");
    if (!hotelId) {
      throw new Error("TenantPrismaService used outside a tenant request context");
    }
    return hotelId;
  }

  get client() {
    const hotelId = this.requireHotelId();
    return prisma.$extends({
      name: "tenant-rls",
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            // Generic cross-model middleware is inherently untyped here — Prisma's
            // per-operation arg types don't unify across models in this hook.
            const mutableArgs = args as Record<string, any>;
            if (!NON_TENANT_MODELS.has(model)) {
              if (operation === "create" && mutableArgs.data && !("hotelId" in mutableArgs.data)) {
                mutableArgs.data.hotelId = hotelId;
              }
              if (operation === "createMany" && Array.isArray(mutableArgs.data)) {
                mutableArgs.data = mutableArgs.data.map((row: Record<string, unknown>) =>
                  "hotelId" in row ? row : { ...row, hotelId }
                );
              }
              if (operation === "upsert" && mutableArgs.create && !("hotelId" in mutableArgs.create)) {
                mutableArgs.create.hotelId = hotelId;
              }
            }

            const [, result] = await prisma.$transaction([
              prisma.$executeRaw`SELECT set_config('app.current_hotel_id', ${hotelId}, true)`,
              query(args),
            ]);
            return result;
          },
        },
      },
    });
  }

  /**
   * `options` passes through to Prisma's `$transaction` (e.g. a longer
   * `timeout` for a transaction with many sequential round trips — Prisma's
   * 5s default interactive-transaction timeout is tight against this dev
   * setup's SSH-tunneled remote DB latency).
   */
  async transaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: { maxWait?: number; timeout?: number }
  ): Promise<T> {
    const hotelId = this.requireHotelId();
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_hotel_id', ${hotelId}, true)`;
      return fn(tx);
    }, options);
  }
}
