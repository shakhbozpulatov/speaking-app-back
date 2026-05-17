import { randomInt } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { LessThan, Repository } from 'typeorm';

import { PendingVerification } from '../database/entities/pending-verification.entity';
import { User } from '../database/entities/user.entity';
import { EmailService } from '../email/email.service';
import type { PublicUser } from './dto/auth.dto';
import { IssuedToken, TokenService } from './token.service';

const CODE_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 10;

export interface RegisterResult {
  pendingId: string;
  email: string;
  expiresInMinutes: number;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
  ttlSeconds: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(PendingVerification)
    private readonly pendings: Repository<PendingVerification>,
    private readonly email: EmailService,
    private readonly tokenService: TokenService,
  ) {}

  async register(email: string, password: string): Promise<RegisterResult> {
    const existing = await this.users.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with that email already exists.');
    }

    await this.cleanupExpired();
    await this.pendings.delete({ email });

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const code = generateCode();
    const codeHash = await bcrypt.hash(code, BCRYPT_ROUNDS);
    const expiresAt = new Date(Date.now() + CODE_TTL_MIN * 60_000);

    const pending = await this.pendings.save(
      this.pendings.create({ email, codeHash, passwordHash, expiresAt }),
    );

    await this.email.sendVerificationCode({ to: email, code, expiresInMinutes: CODE_TTL_MIN });

    return { pendingId: pending.id, email, expiresInMinutes: CODE_TTL_MIN };
  }

  async verify(pendingId: string, code: string): Promise<AuthResult> {
    const pending = await this.pendings.findOne({ where: { id: pendingId } });
    if (!pending) {
      throw new BadRequestException('Verification request not found or expired.');
    }
    if (pending.expiresAt.getTime() < Date.now()) {
      await this.pendings.delete({ id: pendingId });
      throw new BadRequestException('Verification code expired. Please request a new one.');
    }
    if (pending.attempts >= MAX_ATTEMPTS) {
      await this.pendings.delete({ id: pendingId });
      throw new BadRequestException('Too many incorrect attempts. Please start over.');
    }

    const ok = await bcrypt.compare(code, pending.codeHash);
    if (!ok) {
      await this.pendings.update({ id: pendingId }, { attempts: pending.attempts + 1 });
      throw new BadRequestException('Incorrect verification code.');
    }

    // Race: another verify may have created the user already
    const existing = await this.users.findOne({ where: { email: pending.email } });
    const user =
      existing ??
      (await this.users.save(
        this.users.create({ email: pending.email, passwordHash: pending.passwordHash }),
      ));

    await this.pendings.delete({ email: pending.email });
    return this.buildAuthResult(user);
  }

  async resend(pendingId: string): Promise<RegisterResult> {
    const pending = await this.pendings.findOne({ where: { id: pendingId } });
    if (!pending) {
      throw new BadRequestException('Verification request not found.');
    }

    const code = generateCode();
    pending.codeHash = await bcrypt.hash(code, BCRYPT_ROUNDS);
    pending.expiresAt = new Date(Date.now() + CODE_TTL_MIN * 60_000);
    pending.attempts = 0;
    await this.pendings.save(pending);

    await this.email.sendVerificationCode({ to: pending.email, code, expiresInMinutes: CODE_TTL_MIN });

    return { pendingId: pending.id, email: pending.email, expiresInMinutes: CODE_TTL_MIN };
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.users.findOne({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid email or password.');

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid email or password.');

    return this.buildAuthResult(user);
  }

  async getById(id: string): Promise<PublicUser> {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new UnauthorizedException('Session no longer valid.');
    return toPublicUser(user);
  }

  private buildAuthResult(user: User): AuthResult {
    const { token, ttlSeconds }: IssuedToken = this.tokenService.sign({
      sub: user.id,
      email: user.email,
    });
    return { user: toPublicUser(user), token, ttlSeconds };
  }

  private async cleanupExpired(): Promise<void> {
    try {
      await this.pendings.delete({ expiresAt: LessThan(new Date()) });
    } catch (err) {
      this.logger.warn(
        `Failed to clean up expired verifications: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    }
  }
}

function generateCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

function toPublicUser(user: User): PublicUser {
  return { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() };
}
