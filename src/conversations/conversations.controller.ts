import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/current-user.decorator';
import { AuthedUser, JwtAuthGuard } from '../auth/jwt.guard';
import { ConversationsService } from './conversations.service';
import {
  ConversationDetailDto,
  ConversationSummaryDto,
  CreateConversationDto,
  RenameConversationDto,
  SendMessageDto,
  SendMessageResponseDto,
} from './dto/conversations.dto';

@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthedUser,
  ): Promise<ConversationSummaryDto[]> {
    return this.conversations.list(user.id);
  }

  @Post()
  @HttpCode(201)
  create(
    @CurrentUser() user: AuthedUser,
    @Body() body: CreateConversationDto,
  ): Promise<ConversationSummaryDto> {
    return this.conversations.create(user.id, body.title);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthedUser,
    @Param('id') id: string,
  ): Promise<ConversationDetailDto> {
    return this.conversations.get(user.id, id);
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: AuthedUser,
    @Param('id') id: string,
    @Body() body: RenameConversationDto,
  ): Promise<ConversationSummaryDto> {
    return this.conversations.rename(user.id, id, body.title);
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(
    @CurrentUser() user: AuthedUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.conversations.delete(user.id, id);
  }

  @Post(':id/messages')
  @HttpCode(200)
  send(
    @CurrentUser() user: AuthedUser,
    @Param('id') id: string,
    @Body() body: SendMessageDto,
  ): Promise<SendMessageResponseDto> {
    return this.conversations.sendMessage(user.id, id, body.content);
  }
}
