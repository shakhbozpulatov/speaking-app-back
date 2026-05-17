import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { PendingVerification } from './entities/pending-verification.entity';
import { User } from './entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL');
        if (!url) {
          throw new Error(
            'DATABASE_URL is not set. Point it at a Postgres instance and try again.',
          );
        }

        const sslEnabled =
          (config.get<string>('DATABASE_SSL') ?? 'false').toLowerCase() ===
          'true';

        return {
          type: 'postgres' as const,
          url,
          ssl: sslEnabled
            ? { rejectUnauthorized: false }
            : false,
          entities: [User, PendingVerification, Conversation, Message],
          /**
           * `synchronize: true` is fine for the take-home: it keeps the
           * Postgres schema aligned with the entities on each boot.
           * For production you would switch this off and run real migrations.
           */
          synchronize: true,
          logging: false,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
