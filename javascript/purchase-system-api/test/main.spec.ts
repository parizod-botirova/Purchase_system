import { RequestMethod } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { setupSwagger } from '@configs/swagger.js';
import { configureApp } from '../src/bootstrap.js';

vi.mock('@configs/env.js', () => ({
  env: () => ({
    APP_CORS_ORIGINS: 'http://localhost:5173,http://localhost:5174',
  }),
}));
vi.mock('@configs/swagger.js', () => ({ setupSwagger: vi.fn() }));

describe('global app configuration', () => {
  it('registers the prefix, CORS, shutdown hooks and API docs', () => {
    const app = {
      setGlobalPrefix: vi.fn(),
      enableCors: vi.fn(),
      enableShutdownHooks: vi.fn(),
    } as unknown as NestFastifyApplication;

    expect(configureApp(app)).toBe(app);
    expect(app.setGlobalPrefix).toHaveBeenCalledWith('api/v1', {
      exclude: [
        { path: 'health', method: RequestMethod.GET },
        { path: 'health/live', method: RequestMethod.GET },
        { path: 'health/ready', method: RequestMethod.GET },
      ],
    });
    expect(app.enableCors).toHaveBeenCalledWith({
      origin: ['http://localhost:5173', 'http://localhost:5174'],
      methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    });
    expect(app.enableShutdownHooks).toHaveBeenCalledOnce();
    expect(setupSwagger).toHaveBeenCalledWith(app);
  });
});
