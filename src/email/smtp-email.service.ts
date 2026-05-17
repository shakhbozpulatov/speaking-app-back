import { Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

import { EmailService, SendVerificationCodeArgs } from './email.service';

const SUBJECT = 'Your Lumen verification code';

export class SmtpEmailService extends EmailService {
  private readonly logger = new Logger(SmtpEmailService.name);
  private readonly transporter: Transporter;

  constructor(
    private readonly from: string,
    host: string,
    port: number,
    user?: string,
    pass?: string,
  ) {
    super();
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });
    this.logger.log(`SMTP configured — sending email via ${host}:${port}.`);
  }

  async sendVerificationCode({ to, code, expiresInMinutes }: SendVerificationCodeArgs): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject: SUBJECT,
      text: buildEmailText(code, expiresInMinutes),
    });
    this.logger.log(`Verification email sent to ${to}.`);
  }
}

function buildEmailText(code: string, expiresInMinutes: number): string {
  return [
    `Your Lumen verification code is: ${code}`,
    '',
    `It expires in ${expiresInMinutes} minutes.`,
    '',
    "If you didn't request this, you can safely ignore the message.",
  ].join('\n');
}
