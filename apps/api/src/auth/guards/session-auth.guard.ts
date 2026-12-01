import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  name: string | null;
  plan: string;
  dayCutoffHour: number;
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly jwtService?: JwtService,
  ) {}

  async resolveUserFromRequest(req: any): Promise<AuthenticatedUser | null> {
    const authHeader: string | undefined =
      req?.headers?.authorization || req?.headers?.Authorization;
    if (!authHeader || typeof authHeader !== 'string') {
      return null;
    }

    const parts = authHeader.trim().split(/\s+/);
    if (parts.length !== 2 || parts[0]?.toLowerCase() !== 'bearer' || !parts[1]) {
      return null;
    }

    const token = parts[1].trim();

    // 1. Check JWT token (issued via NestJS /auth/login or /auth/register)
    if (token.split('.').length === 3 && this.jwtService) {
      try {
        const payload = await this.jwtService.verifyAsync<{ sub: string }>(token, {
          secret: process.env.JWT_SECRET ?? 'super-secret',
        });
        if (payload?.sub) {
          const user = await this.prisma.user.findUnique({
            where: { id: payload.sub },
            select: {
              id: true,
              email: true,
              name: true,
              plan: true,
              dayCutoffHour: true,
            },
          });
          if (user) return user;
        }
      } catch {
        // Fall through to DB session lookup
      }
    }

    // 2. Check NextAuth / API opaque token in Session table
    const session = await this.prisma.session.findUnique({
      where: { sessionToken: token },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            plan: true,
            dayCutoffHour: true,
          },
        },
      },
    });

    if (!session || session.expires <= new Date() || !session.user) {
      return null;
    }

    return session.user;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const user = await this.resolveUserFromRequest(req);
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    req.user = user;
    return true;
  }
}

@Injectable()
export class OptionalAuthGuard extends SessionAuthGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    try {
      const user = await this.resolveUserFromRequest(req);
      if (user) req.user = user;
    } catch {
      // Optional auth ignores invalid headers
    }
    return true;
  }
}

