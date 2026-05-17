import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const lowerEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @Transform(lowerEmail)
  @IsEmail({}, { message: 'A valid email is required.' })
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters.' })
  @MaxLength(128)
  password!: string;
}

export class VerifyDto {
  @IsString()
  pendingId!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'Code must be 6 digits.' })
  code!: string;
}

export class ResendCodeDto {
  @IsString()
  pendingId!: string;
}

export class LoginDto {
  @Transform(lowerEmail)
  @IsEmail({}, { message: 'A valid email is required.' })
  @MaxLength(254)
  email!: string;

  @IsString()
  @Length(1, 128)
  password!: string;
}

export interface PublicUser {
  id: string;
  email: string;
  createdAt: string;
}
