// Must be first: loads the repository .env before any module-level
// process.env read (for example the throttler limit in AppModule).
import './common/load-env.js';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { configureApp } from './common/configure-app.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Global validation pipe + uniform exception filter.
  configureApp(app);

  // Interactive API reference at http://localhost:3000/docs (JSON at
  // /docs-json). Generated from the same nest decorators that route and
  // validate every request; it is intentionally outside the JWT guard so
  // the contract can be browsed, while every operation behind it remains
  // guarded as before.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('S.I.T API')
    .setDescription('S.I.T (Study In Tunisia) — REST API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, swaggerDocument);

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port, '0.0.0.0');
}

bootstrap();
