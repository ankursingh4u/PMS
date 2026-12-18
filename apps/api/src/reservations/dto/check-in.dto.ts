import { IsOptional, IsString } from "class-validator";

export class CheckInDto {
  /** If the room wasn't already assigned via /assign-room, provide it here — combines both steps for a walk-in. */
  @IsOptional()
  @IsString()
  roomId?: string;
}
