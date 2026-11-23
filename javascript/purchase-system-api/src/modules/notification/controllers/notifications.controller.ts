import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok, paginated } from '@shared/utils/response.js';
import { NotificationsService } from '../services/notifications.service.js';
import {
  listNotificationsQuerySchema,
  updatePreferencesSchema,
  type ListNotificationsQuery,
  type UpdatePreferencesInput,
} from '../validators/notifications.validator.js';

const UuidParam = new ZodValidationPipe(z.uuid());

/** Own-scoped: every route reads or changes only the signed-in user's rows (no permission
 * beyond being signed in). */
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(listNotificationsQuerySchema)) query: ListNotificationsQuery,
  ) {
    const result = await this.notifications.list(user.id, query);
    return paginated(result.items, result.page, result.limit, result.total);
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: AuthUser) {
    return ok(await this.notifications.unreadCount(user.id));
  }

  @Get('preferences')
  async getPreferences(@CurrentUser() user: AuthUser) {
    return ok(await this.notifications.getPreferences(user.id));
  }

  @Patch('preferences')
  async setPreferences(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updatePreferencesSchema)) body: UpdatePreferencesInput,
  ) {
    return ok(await this.notifications.setPreferences(user.id, body.preferences));
  }

  @Patch(':id/read')
  @HttpCode(200)
  async markRead(@CurrentUser() user: AuthUser, @Param('id', UuidParam) id: string) {
    return ok(await this.notifications.markRead(user.id, id));
  }

  @Post('read-all')
  @HttpCode(200)
  async readAll(@CurrentUser() user: AuthUser) {
    return ok(await this.notifications.markAllRead(user.id));
  }
}
