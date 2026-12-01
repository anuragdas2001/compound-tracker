import { Global, Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";

import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtStrategy } from "./strategies/jwt.strategy";
import { SessionAuthGuard, OptionalAuthGuard } from "./guards/session-auth.guard";
import { RateLimitGuard } from "../common/rate-limit.guard";

import { UsersModule } from "../users/users.module";

@Global()
@Module({
  imports: [
    UsersModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? "super-secret",
      signOptions: {
        expiresIn: "7d",
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    SessionAuthGuard,
    OptionalAuthGuard,
    RateLimitGuard,
  ],
  exports: [
    AuthService,
    JwtModule,
    SessionAuthGuard,
    OptionalAuthGuard,
    RateLimitGuard,
  ],
})
export class AuthModule {}
