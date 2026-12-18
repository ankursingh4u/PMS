import { Injectable } from "@nestjs/common";
import { ClsService } from "nestjs-cls";
import { Prisma } from "@hotel-suite/db";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";

export interface RecordActivityInput {
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
}

/** Every mutating service call goes through this, per CLAUDE.md. */
@Injectable()
export class ActivityLogService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly cls: ClsService
  ) {}

  async record(input: RecordActivityInput): Promise<void> {
    const userId = this.cls.get<string>("userId") ?? null;
    // hotelId is injected by TenantPrismaService's extension at runtime — the
    // static Prisma types can't see that, hence the cast.
    await this.db.client.activityLog.create({
      data: {
        userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        before: input.before ?? undefined,
        after: input.after ?? undefined,
        reason: input.reason,
      } as any,
    });
  }

  /**
   * For use inside a `TenantPrismaService.transaction()` callback. That `tx`
   * is the raw Prisma transaction client — it does NOT go through the
   * `$extends` wrapper that auto-stamps hotelId, so it must be passed in
   * explicitly here (same reason every other `tx.<model>.create()` inside a
   * business transaction needs an explicit hotelId). Without this, a log
   * write made via the plain `record()` above would commit on its own
   * connection even if the enclosing transaction later rolled back.
   */
  async recordTx(
    tx: Prisma.TransactionClient,
    hotelId: string,
    input: RecordActivityInput
  ): Promise<void> {
    const userId = this.cls.get<string>("userId") ?? null;
    await tx.activityLog.create({
      data: {
        hotelId,
        userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        before: input.before ?? undefined,
        after: input.after ?? undefined,
        reason: input.reason,
      },
    });
  }
}
