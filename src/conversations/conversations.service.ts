import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { Conversation } from '../database/entities/conversation.entity';
import { Message } from '../database/entities/message.entity';
import { LlmService, LlmTurn } from '../llm/llm.service';
import type {
  ConversationDetailDto,
  ConversationSummaryDto,
  MessageDto,
  SendMessageResponseDto,
} from './dto/conversations.dto';

const MAX_HISTORY = 20;
const TITLE_MAX = 48;

@Injectable()
export class ConversationsService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversations: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
    private readonly llm: LlmService,
  ) {}

  async list(userId: string): Promise<ConversationSummaryDto[]> {
    const rows = await this.conversations.find({
      where: { userId },
      order: { updatedAt: 'DESC' },
    });
    return rows.map(toSummary);
  }

  async get(userId: string, id: string): Promise<ConversationDetailDto> {
    const conv = await this.requireOwned(userId, id);
    const messages = await this.messages.find({
      where: { conversationId: id },
      order: { createdAt: 'ASC' },
    });
    return { ...toSummary(conv), messages: messages.map(toMessageDto) };
  }

  async create(userId: string, title?: string): Promise<ConversationSummaryDto> {
    const conv = await this.conversations.save(
      this.conversations.create({ userId, title: title?.trim() || 'New chat' }),
    );
    return toSummary(conv);
  }

  async rename(userId: string, id: string, title: string): Promise<ConversationSummaryDto> {
    const conv = await this.requireOwned(userId, id);
    conv.title = title.trim() || 'New chat';
    return toSummary(await this.conversations.save(conv));
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.requireOwned(userId, id);
    await this.conversations.delete({ id });
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    content: string,
  ): Promise<SendMessageResponseDto> {
    const conv = await this.requireOwned(userId, conversationId);
    const history = await this.loadHistory(conversationId);
    const userMessage = await this.persistMessage(conversationId, 'user', content);

    if (history.length === 0 && isUntitled(conv)) {
      conv.title = deriveTitle(content);
      await this.conversations.save(conv);
    }

    try {
      const turns = this.buildTurns(history, content);
      const { reply } = await this.llm.complete(turns);
      const assistantMessage = await this.persistMessage(conversationId, 'assistant', reply);
      const refreshed = await this.touchConversation(conv);

      return {
        conversation: toSummary(refreshed),
        userMessage: toMessageDto(userMessage),
        assistantMessage: toMessageDto(assistantMessage),
      };
    } catch (err) {
      const errorText = err instanceof Error ? err.message : 'Unknown error';
      await this.persistMessage(conversationId, 'assistant', '', errorText);
      await this.touchConversation(conv);
      throw err;
    }
  }

  private async requireOwned(userId: string, id: string): Promise<Conversation> {
    const conv = await this.conversations.findOne({ where: { id } });
    if (!conv) throw new NotFoundException('Conversation not found.');
    if (conv.userId !== userId) {
      throw new ForbiddenException('You do not have access to this conversation.');
    }
    return conv;
  }

  private async loadHistory(conversationId: string): Promise<Message[]> {
    return this.messages.find({
      where: { conversationId, errorText: IsNull() },
      order: { createdAt: 'ASC' },
    });
  }

  private persistMessage(
    conversationId: string,
    role: 'user' | 'assistant',
    content: string,
    errorText?: string,
  ): Promise<Message> {
    return this.messages.save(
      this.messages.create({ conversationId, role, content, errorText: errorText ?? null }),
    );
  }

  private buildTurns(history: Message[], userContent: string): LlmTurn[] {
    return [
      ...history.slice(-MAX_HISTORY).map<LlmTurn>((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: userContent },
    ];
  }

  private async touchConversation(conv: Conversation): Promise<Conversation> {
    conv.updatedAt = new Date();
    return this.conversations.save(conv);
  }
}

function isUntitled(conv: Conversation): boolean {
  return conv.title === 'New chat' || !conv.title;
}

function toSummary(c: Conversation): ConversationSummaryDto {
  return {
    id: c.id,
    title: c.title,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

function toMessageDto(m: Message): MessageDto {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    errorText: m.errorText ?? null,
    createdAt: m.createdAt.toISOString(),
  };
}

function deriveTitle(text: string): string {
  const firstLine = text.split('\n').map((s) => s.trim()).find(Boolean) ?? '';
  if (!firstLine) return 'New chat';
  if (firstLine.length <= TITLE_MAX) return firstLine;
  return firstLine.slice(0, TITLE_MAX).trimEnd() + '…';
}
