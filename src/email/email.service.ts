export interface SendVerificationCodeArgs {
  to: string;
  code: string;
  expiresInMinutes: number;
}

export abstract class EmailService {
  abstract sendVerificationCode(args: SendVerificationCodeArgs): Promise<void>;
}
