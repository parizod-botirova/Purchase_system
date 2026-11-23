import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { env } from './env.js';

/** Swagger UI at /api/docs when API_DOCS_ENABLED=true. */
export function setupSwagger(app: INestApplication): void {
  if (!env().API_DOCS_ENABLED) return;
  const config = new DocumentBuilder()
    .setTitle('Purchase System API')
    .setDescription('Unicon.uz internal procurement system (NestJS twin)')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );
}
