import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";

/** A claimed job's lease expires after this long — a crashed bridge process never permanently strands a job. */
const LEASE_MS = 30_000;

@Injectable()
export class PrintJobService {
  constructor(private readonly db: TenantPrismaService) {}

  /** Atomically claims the oldest eligible job (queued, or claimed with an expired lease) for this hotel. */
  async claimNext() {
    return this.db.transaction(async (tx) => {
      const staleBefore = new Date(Date.now() - LEASE_MS);
      const rows = await tx.$queryRaw<any[]>`
        SELECT * FROM print_job
        WHERE status = 'queued' OR (status = 'claimed' AND claimed_at < ${staleBefore})
        ORDER BY created_at ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      `;
      const row = rows[0];
      if (!row) return null;

      return tx.printJob.update({
        where: { id: row.id },
        data: { status: "claimed", claimedAt: new Date(), attempts: { increment: 1 } },
        include: { printer: true },
      });
    });
  }

  /** On failure, retries once against the route's configured fallback printer, if any. */
  async report(jobId: string, status: "printed" | "failed", error?: string) {
    const job = await this.db.client.printJob.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundException("Print job not found");

    if (status === "printed") {
      return this.db.client.printJob.update({ where: { id: jobId }, data: { status: "printed", lastError: null } });
    }

    const failed = await this.db.client.printJob.update({
      where: { id: jobId },
      data: { status: "failed", lastError: error ?? "Unknown error" },
    });

    const route = await this.db.client.printerRoute.findFirst({ where: { printerId: job.printerId } });
    if (route?.fallbackPrinterId && route.fallbackPrinterId !== job.printerId) {
      await this.db.client.printJob.create({
        data: {
          kotId: job.kotId,
          billId: job.billId,
          printerId: route.fallbackPrinterId,
          payload: job.payload,
        } as any,
      });
    }

    return failed;
  }
}
