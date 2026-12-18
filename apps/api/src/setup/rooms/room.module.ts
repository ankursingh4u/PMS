import { Module } from "@nestjs/common";
import { QrTokenModule } from "../../qr/qr-token.module";
import { RoomController } from "./room.controller";
import { RoomService } from "./room.service";

@Module({
  imports: [QrTokenModule],
  controllers: [RoomController],
  providers: [RoomService],
})
export class RoomModule {}
