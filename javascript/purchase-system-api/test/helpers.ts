import { Controller, Get, type Type } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import jwt from 'jsonwebtoken';
import { AppModule } from '../src/app.module.js';
import { configureApp, createAdapter } from '../src/bootstrap.js';
import { env } from '../src/configs/env.js';
import { RequirePermission } from '../src/shared/decorators/require-permission.decorator.js';
import { ok } from '../src/shared/utils/response.js';

/** Test-only routes to exercise the global guards. */
@Controller('test-probe')
export class ProbeController {
  @Get('signed-in')
  signedIn() {
    return ok({ status: 'ok' });
  }

  @RequirePermission('users:read')
  @Get('needs-permission')
  needsPermission() {
    return ok({ status: 'ok' });
  }
}

export async function bootTestApp(
  extraControllers: Type[] = [ProbeController],
): Promise<NestFastifyApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: extraControllers,
  }).compile();
  const app = configureApp(
    moduleRef.createNestApplication<NestFastifyApplication>(createAdapter(), {
      logger: ['error'],
    }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

export function accessToken(
  sub = '00000000-0000-0000-0000-000000000001',
  algorithm: jwt.Algorithm = 'HS256',
): string {
  return jwt.sign(
    { sid: '00000000-0000-0000-0000-0000000000aa' },
    env().JWT_ACCESS_SECRET,
    { subject: sub, expiresIn: 60, algorithm },
  );
}
