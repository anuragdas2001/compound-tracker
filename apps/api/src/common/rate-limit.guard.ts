import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const RATE_LIMIT_KEY = 'rate_limit_config';

export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

export const RateLimit = (limit: number = 60, windowMs: number = 60_000) =>
  SetMetadata(RATE_LIMIT_KEY, { limit, windowMs });

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();

  constructor(@Optional() private readonly reflector?: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (process.env.NODE_ENV === 'test' && !process.env.ENABLE_RATE_LIMIT_TEST) {
      return true;
    }

    const config = this.reflector?.getAllAndOverride<RateLimitConfig>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) || { limit: 120, windowMs: 60_000 };

    const req = context.switchToHttp().getRequest();
    const userId = req?.user?.id;
    const ip =
      req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
      req?.ip ||
      'unknown';
    const route = `${req?.method || 'REQ'}:${req?.route?.path || req?.url || ''}`;
    const key = `${userId || ip}:${route}`;

    const now = Date.now();
    if (this.buckets.size > 5000) {
      for (const [k, v] of this.buckets.entries()) {
        if (v.resetAt <= now) this.buckets.delete(k);
      }
    }

    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + config.windowMs });
      return true;
    }

    if (existing.count >= config.limit) {
      throw new HttpException(
        'Too many requests. Please wait a moment and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    existing.count++;
    return true;
  }
}

