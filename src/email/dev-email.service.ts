import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Logger } from '@nestjs/common';

import { EmailService, SendVerificationCodeArgs } from './email.service';

const LOG_FILE = join(tmpdir(), 'lumen-emails.log');

export class DevEmailService extends EmailService {
  private readonly logger = new Logger(DevEmailService.name);

  constructor() {
    super();
    this.logger.log(
      `SMTP not configured — verification codes will be printed to the console and appended to ${LOG_FILE}.`,
    );
  }

  async sendVerificationCode({ to, code, expiresInMinutes }: SendVerificationCodeArgs): Promise<void> {
    const banner =
      '\n' +
      '╭─── 📬  LUMEN VERIFICATION CODE ───────────────────╮\n' +
      `│  to:    ${to.padEnd(40)}│\n` +
      `│  code:  ${code.padEnd(40)}│\n` +
      `│  ttl:   ${(expiresInMinutes + ' minutes').padEnd(40)}│\n` +
      '╰────────────────────────────────────────────────────╯\n';
    this.logger.log(banner);

    try {
      await fs.appendFile(LOG_FILE, `[${new Date().toISOString()}] to=${to} code=${code}\n`);
    } catch {
      /* non-fatal */
    }
  }
}
