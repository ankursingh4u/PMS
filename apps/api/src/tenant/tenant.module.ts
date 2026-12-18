import { Global, Module } from "@nestjs/common";
import { TenantGuard } from "./tenant.guard";
import { TenantPrismaService } from "./tenant-prisma.service";

@Global()
@Module({
  providers: [TenantGuard, TenantPrismaService],
  exports: [TenantGuard, TenantPrismaService],
})
export class TenantModule {}
