import fastifyMultipart from '@fastify/multipart';
import { RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { env } from '@configs/env.js';
import { setupSwagger } from '@configs/swagger.js';

export function createAdapter(): FastifyAdapter {
  return new FastifyAdapter({
    bodyLimit: (env().FILE_MAX_MB + 1) * 1024 * 1024,
  });
}

/** Prefix, CORS, shutdown hooks and docs: shared by main.ts and the e2e tests. */
export function configureApp(
  app: NestFastifyApplication,
): NestFastifyApplication {
  app.setGlobalPrefix('api/v1', {
    exclude: [
      { path: 'health', method: RequestMethod.GET },
      { path: 'health/live', method: RequestMethod.GET },
      { path: 'health/ready', method: RequestMethod.GET },
    ],
  });
  app.enableCors({
    origin: env()
      .APP_CORS_ORIGINS.split(',')
      .map((o) => o.trim()),
    // The Fastify adapter defaults to GET,HEAD,POST only, which blocks every PATCH/PUT/DELETE
    // from the browser. List all verbs the API uses so mutations pass the CORS preflight.
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  app.enableShutdownHooks();
  setupSwagger(app);
  return app;
}

export async function createApp(): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    createAdapter(),
    {
      logger:
        env().NODE_ENV === 'test'
          ? ['error', 'warn']
          : ['log', 'error', 'warn'],
    },
  );
  await app.register(fastifyMultipart, {
    limits: { fileSize: env().FILE_MAX_MB * 1024 * 1024, files: 1 },
  });
  return configureApp(app);
}
