import { Module } from "@nestjs/common";
import { ReasonCodeController } from "./reason-code.controller";

@Module({
  controllers: [ReasonCodeController],
})
export class ReasonCodeModule {}
