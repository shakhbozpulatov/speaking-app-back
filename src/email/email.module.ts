import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { DevEmailService } from './dev-email.service';
import { EmailService } from './email.service';
import { SmtpEmailService } from './smtp-email.service';

@Global()
@Module({
  providers: [
    {
      provide: EmailService,
      inject: [ConfigService],
      useFactory: (config: ConfigService): EmailService => {
        const host = config.get<string>('SMTP_HOST');
        if (!host) return new DevEmailService();

        const from = config.get<string>('EMAIL_FROM') ?? 'Lumen <no-reply@lumen.local>';
        const port = Number(config.get<string>('SMTP_PORT') ?? 587);
        const user = config.get<string>('SMTP_USER');
        const pass = config.get<string>('SMTP_PASS');

        return new SmtpEmailService(from, host, port, user, pass);
      },
    },
  ],
  exports: [EmailService],
})
export class EmailModule {}
