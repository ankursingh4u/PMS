import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { ClsService } from "nestjs-cls";
import { TenantPrismaService } from "../tenant/tenant-prisma.service";
import { LoginDto } from "./dto/login.dto";
import { PinLoginDto } from "./dto/pin-login.dto";

const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCK_MINUTES = 15;

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: TenantPrismaService,
    private readonly jwt: JwtService,
    private readonly cls: ClsService
  ) {}

  async login(dto: LoginDto): Promise<TokenPair> {
    const user = await this.db.client.user.findFirst({
      where: { email: dto.email, active: true },
    });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException("Invalid email or password");
    }
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException("Invalid email or password");
    }
    return this.issueTokens(user.id, user.hotelId);
  }

  /** For a PIN-pad "pick your name" screen. */
  async pinLoginUsers() {
    const hotelId = this.requireHotelId();
    return this.db.client.user.findMany({
      where: { hotelId, active: true, pinHash: { not: null } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }

  async pinLogin(dto: PinLoginDto): Promise<TokenPair> {
    const user = await this.db.client.user.findFirst({
      where: { id: dto.userId, active: true },
    });
    if (!user || !user.pinHash) {
      throw new UnauthorizedException("PIN login not available for this user");
    }

    if (user.pinLockedUntil && user.pinLockedUntil.getTime() > Date.now()) {
      throw new UnauthorizedException("PIN locked, try again later");
    }

    const valid = await bcrypt.compare(dto.pin, user.pinHash);
    if (!valid) {
      const attempts = user.pinAttempts + 1;
      const lock = attempts >= PIN_MAX_ATTEMPTS;
      await this.db.client.user.update({
        where: { id: user.id },
        data: {
          pinAttempts: lock ? 0 : attempts,
          pinLockedUntil: lock ? new Date(Date.now() + PIN_LOCK_MINUTES * 60_000) : null,
        },
      });
      throw new UnauthorizedException("Incorrect PIN");
    }

    await this.db.client.user.update({
      where: { id: user.id },
      data: { pinAttempts: 0, pinLockedUntil: null },
    });

    return this.issueTokens(user.id, user.hotelId);
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    let payload: { sub: string; hotelId: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    const hotelId = this.requireHotelId();
    if (payload.hotelId !== hotelId) {
      throw new UnauthorizedException("Refresh token does not match the current hotel");
    }

    const user = await this.db.client.user.findFirst({
      where: { id: payload.sub, active: true },
    });
    if (!user) {
      throw new UnauthorizedException("User not found or inactive");
    }

    return this.issueTokens(user.id, user.hotelId);
  }

  private requireHotelId(): string {
    const hotelId = this.cls.get<string>("hotelId");
    if (!hotelId) throw new UnauthorizedException("No tenant context");
    return hotelId;
  }

  private async issueTokens(userId: string, hotelId: string): Promise<TokenPair> {
    const payload = { sub: userId, hotelId };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: "15m",
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: "30d",
    });
    return { accessToken, refreshToken };
  }
}
