import { Injectable } from "@nestjs/common";
import { prisma } from "@hotel-suite/db";

@Injectable()
export class HealthService {
  async check() {
    await prisma.$queryRaw`SELECT 1`;
    return { status: "ok", database: "connected" };
  }
}
