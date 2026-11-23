import { Controller, Get, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Public } from '@shared/decorators/public.decorator.js';
import { ok } from '@shared/utils/response.js';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** `GET /api/v1`: API name and version. */
  @Public()
  @Get()
  info() {
    return ok(this.appService.info());
  }

  @Public()
  @Get('health')
  health() {
    return ok({ status: 'ok' });
  }

  @Public()
  @Get('health/live')
  live() {
    return ok({ status: 'ok' });
  }

  @Public()
  @Get('health/ready')
  async ready(@Res({ passthrough: true }) reply: FastifyReply) {
    const readiness = await this.appService.readiness();
    void reply.status(readiness.status === 'ok' ? 200 : 503);
    return ok(readiness);
  }
}
