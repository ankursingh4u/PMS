import { Injectable, NotFoundException } from "@nestjs/common";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";

/** Vendor bills are created only via a goods receipt (Phase 4 scope) — this service is read-only. */
@Injectable()
export class VendorBillService {
  constructor(private readonly db: TenantPrismaService) {}

  list() {
    return this.db.client.vendorBill.findMany({
      include: { vendor: true, payments: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string) {
    const bill = await this.db.client.vendorBill.findUnique({
      where: { id },
      include: { vendor: true, payments: true, goodsReceipt: true },
    });
    if (!bill) throw new NotFoundException("Vendor bill not found");
    return bill;
  }
}
