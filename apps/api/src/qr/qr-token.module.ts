import { Module } from "@nestjs/common";
import { QrTokenService } from "./qr-token.service";
import { QrTokenGuard } from "./qr-token.guard";

@Module({
  providers: [QrTokenService, QrTokenGuard],
  exports: [QrTokenService, QrTokenGuard],
})
export class QrTokenModule {}
