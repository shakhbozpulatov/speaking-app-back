import { Global, Module } from '@nestjs/common';

import { LlmService } from './llm.service';
import { OpenAiLlmService } from './openai-llm.service';

@Global()
@Module({
  providers: [{ provide: LlmService, useClass: OpenAiLlmService }],
  exports: [LlmService],
})
export class LlmModule {}
