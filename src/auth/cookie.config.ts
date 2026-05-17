import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';

@Injectable()
export class CookieConfig {
  private readonly secure: boolean;
  private readonly domain: string | undefined;

  constructor(config: ConfigService) {
    this.secure = config.get<string>('COOKIE_SECURE')?.toLowerCase() === 'true';
    this.domain = config.get<string>('COOKIE_DOMAIN') || undefined;
  }

  buildOptions(maxAgeMs: number): CookieOptions {
    return {
      httpOnly: true,
      sameSite: this.secure ? 'none' : 'lax',
      secure: this.secure,
      path: '/',
      domain: this.domain,
      maxAge: maxAgeMs,
    };
  }
}
