import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import { TokenService } from './token.service';

export const AUTH_COOKIE = 'lumen_session';

export interface AuthedUser {
  id: string;
  email: string;
}

export interface AuthedRequest extends Request {
  user?: AuthedUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly tokenService: TokenService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();

    const fromCookie = (req.cookies as Record<string, string> | undefined)?.[AUTH_COOKIE];
    const fromHeader = extractBearer(req.headers.authorization);
    const token = fromCookie ?? fromHeader;

    if (!token) {
      throw new UnauthorizedException('Authentication required.');
    }

    try {
      const payload = this.tokenService.verify(token);
      req.user = { id: payload.sub, email: payload.email };
      return true;
    } catch {
      throw new UnauthorizedException('Session expired. Please log in again.');
    }
  }
}

function extractBearer(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, value] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !value) return null;
  return value;
}
