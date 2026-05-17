import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateConversationDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;
}

export class RenameConversationDto {
  @IsString()
  @MinLength(1, { message: 'Title cannot be empty.' })
  @MaxLength(120)
  title!: string;
}

export class SendMessageDto {
  @IsString()
  @MinLength(1, { message: 'Message cannot be empty.' })
  @MaxLength(4000)
  content!: string;
}

export interface MessageDto {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  errorText: string | null;
  createdAt: string;
}

export interface ConversationSummaryDto {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetailDto extends ConversationSummaryDto {
  messages: MessageDto[];
}

export interface SendMessageResponseDto {
  conversation: ConversationSummaryDto;
  userMessage: MessageDto;
  assistantMessage: MessageDto;
}
