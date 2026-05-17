import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';

import { AuthService } from './auth.service';
import { CookieConfig } from './cookie.config';
import { CurrentUser } from './current-user.decorator';
import {
  LoginDto,
  PublicUser,
  RegisterDto,
  ResendCodeDto,
  VerifyDto,
} from './dto/auth.dto';
import { AUTH_COOKIE, AuthedUser, JwtAuthGuard } from './jwt.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookieConfig: CookieConfig,
  ) {}

  @Post('register')
  @HttpCode(202)
  register(@Body() body: RegisterDto) {
    return this.auth.register(body.email, body.password);
  }

  @Post('verify')
  @HttpCode(200)
  async verify(
    @Body() body: VerifyDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: PublicUser }> {
    const { user, token, ttlSeconds } = await this.auth.verify(body.pendingId, body.code);
    this.setAuthCookie(res, token, ttlSeconds);
    return { user };
  }

  @Post('resend-code')
  @HttpCode(200)
  resend(@Body() body: ResendCodeDto) {
    return this.auth.resend(body.pendingId);
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: PublicUser }> {
    const { user, token, ttlSeconds } = await this.auth.login(body.email, body.password);
    this.setAuthCookie(res, token, ttlSeconds);
    return { user };
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(AUTH_COOKIE, this.cookieConfig.buildOptions(0));
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user: AuthedUser): Promise<{ user: PublicUser }> {
    return { user: await this.auth.getById(user.id) };
  }

  private setAuthCookie(res: Response, token: string, ttlSeconds: number): void {
    res.cookie(AUTH_COOKIE, token, this.cookieConfig.buildOptions(ttlSeconds * 1000));
  }
}
