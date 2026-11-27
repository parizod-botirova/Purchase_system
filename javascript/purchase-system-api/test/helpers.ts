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
  sid = '00000000-0000-0000-0000-0000000000aa',
): string {
  return jwt.sign(
    { sid },
    env().JWT_ACCESS_SECRET,
    { subject: sub, expiresIn: 60, algorithm },
  );
}

/** The two files step 1 needs (department report + specification), as metadata rows only. */
export async function startDocs(
  db: { query: <T>(sql: string, params?: unknown[]) => Promise<T> },
): Promise<{ report_file_id: string; specification_file_id: string }> {
  const row = async (name: string) => {
    const [f] = await db.query<{ id: string }[]>(
      `INSERT INTO files (storage_key, file_name, mime_type, size_bytes, sha256)
       VALUES ('test/' || gen_random_uuid(), $1, 'application/pdf', 1, repeat('0', 64)) RETURNING id`,
      [name],
    );
    return f.id;
  };
  return { report_file_id: await row('hisobot.pdf'), specification_file_id: await row('spetsifikatsiya.pdf') };
}

/** A real signed-in user with no roles (so no permissions) and a live session, for the guard
 * tests: the guard checks the session in the database, so a made-up session id gets 401. */
export async function liveSession(
  db: { query: <T>(sql: string, params?: unknown[]) => Promise<T> },
): Promise<{ userId: string; sessionId: string }> {
  const [{ id: positionId }] = await db.query<{ id: string }[]>(
    `INSERT INTO positions (department_id, position_type_id, name_uz)
     SELECT d.id, (SELECT id FROM position_types ORDER BY code LIMIT 1), 'Test probe'
       FROM departments d WHERE d.slug = 'administratsiya'
     RETURNING id`,
  );
  const [{ id: userId }] = await db.query<{ id: string }[]>(
    `INSERT INTO users (number, status, position_id)
     VALUES ('ZZ-' || gen_random_uuid(), 'active', $1)
     RETURNING id`,
    [positionId],
  );
  const [{ id: sessionId }] = await db.query<{ id: string }[]>(
    `INSERT INTO user_sessions (user_id, refresh_token_hash, family_id, expires_at)
     VALUES ($1, encode(gen_random_bytes(32), 'hex'), gen_random_uuid(), now() + interval '1 hour')
     RETURNING id`,
    [userId],
  );
  return { userId, sessionId };
}
