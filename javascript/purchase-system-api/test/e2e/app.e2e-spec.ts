import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { nonSnakeCaseKeys } from '../../src/shared/utils/snake-case.js';
import type { DataSource } from 'typeorm';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { accessToken, bootTestApp, liveSession } from '../helpers.js';

describe('App (e2e)', () => {
  let app: NestFastifyApplication;
  let probe: { userId: string; sessionId: string };

  beforeAll(async () => {
    app = await bootTestApp();
    probe = await liveSession(app.get<DataSource>(DATA_SOURCE));
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('GET /health and /health/live → 200 outside /api/v1', async () => {
    await http()
      .get('/health')
      .expect(200, { success: true, data: { status: 'ok' } });
    await http().get('/health/live').expect(200);
  });

  it('GET /health/ready → 200 with every dependency up', async () => {
    const res = await http().get('/health/ready').expect(200);
    expect(res.body.data.checks).toEqual({
      database: 'up',
      redis: 'up',
      kafka: 'up',
      storage: 'up',
    });
  });

  it('GET /api/v1 → name and version in the envelope', async () => {
    const res = await http().get('/api/v1').expect(200);
    expect(res.body).toEqual({
      success: true,
      data: { name: 'purchase-system-api', version: '0.1.0' },
    });
  });

  it('unknown route → 404 error envelope, localized from Accept-Language', async () => {
    const uz = await http().get('/api/v1/nope').expect(404);
    expect(uz.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Topilmadi' },
    });
    const en = await http()
      .get('/api/v1/nope')
      .set('Accept-Language', 'en-US')
      .expect(404);
    expect(en.body.error.message).toBe('Not found');
  });

  it('routes are private by default → 401 AUTH_REQUIRED', async () => {
    const res = await http().get('/api/v1/test-probe/signed-in').expect(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
    await http()
      .get('/api/v1/test-probe/signed-in')
      .set('Authorization', 'Bearer not-a-token')
      .expect(401);
  });

  it('only HS256 tokens are accepted (BUG-00-3)', async () => {
    const token = accessToken(undefined, 'HS512');
    const res = await http()
      .get('/api/v1/test-probe/signed-in')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('a valid token passes; a missing permission → 403 PERMISSION_DENIED', async () => {
    const auth = { Authorization: `Bearer ${accessToken(probe.userId, 'HS256', probe.sessionId)}` };
    await http().get('/api/v1/test-probe/signed-in').set(auth).expect(200);
    const res = await http()
      .get('/api/v1/test-probe/needs-permission')
      .set(auth)
      .expect(403);
    expect(res.body.error.code).toBe('PERMISSION_DENIED');
  });

  it('Swagger renders at /api/docs', async () => {
    await http().get('/api/docs').expect(200);
  });

  it('every response key is snake_case (D4)', async () => {
    for (const path of ['/health/ready', '/api/v1', '/api/v1/nope']) {
      const res = await http().get(path);
      expect(nonSnakeCaseKeys(res.body)).toEqual([]);
    }
  });
});
