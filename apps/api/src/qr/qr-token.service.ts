import { Injectable, UnauthorizedException } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";

export interface QrTablePayload {
  hotelId: string;
  outletId: string;
  type: "table";
  tableId: string;
}

export interface QrRoomPayload {
  hotelId: string;
  outletId: string;
  type: "room";
  roomId: string;
}

export type QrPayload = QrTablePayload | QrRoomPayload;

/**
 * Table/room QR codes are printed and static, so tokens carry no expiry —
 * they're HMAC-signed with QR_SECRET instead, so a guest device can't forge
 * or tamper with the hotelId/outletId/tableId/roomId it carries.
 */
@Injectable()
export class QrTokenService {
  private get secret(): string {
    const secret = process.env.QR_SECRET;
    if (!secret) throw new Error("QR_SECRET is not configured");
    return secret;
  }

  sign(payload: QrPayload): string {
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = createHmac("sha256", this.secret).update(body).digest("base64url");
    return `${body}.${signature}`;
  }

  verify(token: string): QrPayload {
    const [body, signature] = token.split(".");
    if (!body || !signature) throw new UnauthorizedException("Malformed QR token");

    const expected = createHmac("sha256", this.secret).update(body).digest("base64url");
    const given = Buffer.from(signature);
    const wanted = Buffer.from(expected);
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new UnauthorizedException("Invalid QR token signature");
    }

    try {
      return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    } catch {
      throw new UnauthorizedException("Malformed QR token");
    }
  }
}
