import {
  BadGatewayException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI, { APIError } from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

import { LlmCompletion, LlmService, LlmTurn } from './llm.service';

@Injectable()
export class OpenAiLlmService extends LlmService {
  private readonly logger = new Logger(OpenAiLlmService.name);
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly systemPrompt: string;

  constructor(private readonly config: ConfigService) {
    super();
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    const baseURL = this.config.get<string>('OPENAI_BASE_URL');
    this.model = this.config.get<string>('OPENAI_MODEL') ?? 'gpt-4o-mini';
    this.systemPrompt =
      this.config.get<string>('SYSTEM_PROMPT') ??
      'You are a friendly, concise speaking partner. Reply in the same language the user used.';

    if (!apiKey) {
      this.logger.warn(
        'OPENAI_API_KEY is not set — chat requests will fail until you configure it.',
      );
    }

    this.client = new OpenAI({
      apiKey: apiKey ?? 'missing',
      baseURL: baseURL || undefined,
    });
  }

  async complete(turns: LlmTurn[]): Promise<LlmCompletion> {
    const messages: ChatCompletionMessageParam[] = [
      { role: 'system', content: this.systemPrompt },
      ...turns.map<ChatCompletionMessageParam>((t) => ({ role: t.role, content: t.content })),
    ];

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages,
        temperature: 0.7,
        max_tokens: 800,
      });

      const reply = completion.choices[0]?.message?.content?.trim();
      if (!reply) {
        throw new BadGatewayException('LLM returned an empty response.');
      }

      return { reply, model: completion.model ?? this.model };
    } catch (err) {
      throw this.normalizeError(err);
    }
  }

  private normalizeError(err: unknown): HttpException {
    if (err instanceof HttpException) return err;

    if (err instanceof APIError) {
      this.logger.error(`LLM API error (${err.status}): ${err.message}`, err.stack);
      if (err.status === 401 || err.status === 403) {
        return new ServiceUnavailableException(
          'The AI provider rejected the API key. Check OPENAI_API_KEY.',
        );
      }
      if (err.status === 429) {
        return new ServiceUnavailableException(
          'The AI provider is rate-limiting the request. Please try again shortly.',
        );
      }
      if (err.status && err.status >= 500) {
        return new BadGatewayException(
          'The AI provider is currently unavailable. Please try again.',
        );
      }
      return new BadGatewayException(err.message);
    }

    const message =
      err instanceof Error ? err.message : 'Unexpected error talking to the LLM.';
    this.logger.error(message, err instanceof Error ? err.stack : undefined);
    return new InternalServerErrorException(message);
  }
}
