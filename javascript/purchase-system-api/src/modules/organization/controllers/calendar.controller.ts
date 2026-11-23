import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@shared/decorators/current-user.decorator.js';
import { RequirePermission } from '@shared/decorators/require-permission.decorator.js';
import { ZodValidationPipe } from '@shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '@shared/types/auth.types.js';
import { ok } from '@shared/utils/response.js';
import { WorkCalendarService } from '../services/work-calendar.service.js';
import {
  calendarDateSchema,
  calendarYearQuerySchema,
  upsertCalendarDaySchema,
  workingDaysQuerySchema,
  type CalendarYearQuery,
  type UpsertCalendarDayInput,
  type WorkingDaysQuery,
} from '../validators/calendar.validator.js';

const DateParam = new ZodValidationPipe(calendarDateSchema);

@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: WorkCalendarService) {}

  @RequirePermission('calendar:read')
  @Get()
  async list(
    @Query(new ZodValidationPipe(calendarYearQuerySchema)) query: CalendarYearQuery,
  ) {
    return ok(await this.calendar.listYear(query.year));
  }

  @RequirePermission('calendar:read')
  @Get('working-days')
  async workingDays(
    @Query(new ZodValidationPipe(workingDaysQuerySchema)) query: WorkingDaysQuery,
  ) {
    return ok({ count: await this.calendar.countWorkingDays(query.from, query.to) });
  }

  @RequirePermission('calendar:update')
  @Put('days/:date')
  async upsert(
    @Param('date', DateParam) date: string,
    @Body(new ZodValidationPipe(upsertCalendarDaySchema)) body: UpsertCalendarDayInput,
    @CurrentUser() actor: AuthUser,
  ) {
    return ok(await this.calendar.upsertDay(date, body, actor.id));
  }

  @RequirePermission('calendar:update')
  @Delete('days/:date')
  @HttpCode(204)
  async remove(@Param('date', DateParam) date: string): Promise<void> {
    await this.calendar.deleteDay(date);
  }
}
