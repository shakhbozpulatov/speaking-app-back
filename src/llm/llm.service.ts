export type LlmRole = 'user' | 'assistant' | 'system';

export interface LlmTurn {
  role: LlmRole;
  content: string;
}

export interface LlmCompletion {
  reply: string;
  model: string;
}

export abstract class LlmService {
  abstract complete(turns: LlmTurn[]): Promise<LlmCompletion>;
}
