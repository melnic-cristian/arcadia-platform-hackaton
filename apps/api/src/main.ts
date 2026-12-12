import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { runMigrations, runSeeds } from './core/boot';
import { config } from './core/config';
import { bootstrapAccounts } from './platform/accounts';
import { cleanupEvents } from './platform/events.service';
import { SEEDS } from '../seed';

async function main() {
  const env = config();
  // Schema and data first: the app only listens once the database tells the full story.
  await runMigrations();
  await runSeeds(SEEDS);
  await bootstrapAccounts();
  await cleanupEvents();

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({ bodyLimit: 12 * 1024 * 1024 }), {
    logger: ['error', 'warn', 'log'],
  });
  app.setGlobalPrefix('api');
  const origins = env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors({
    origin: origins.includes('*') ? true : origins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  await app.listen(env.PORT, '0.0.0.0');
  console.log(`[boot] listening on ${env.PORT}`);
}

main().catch((e) => {
  console.error('[boot] failed:', (e as Error).message);
  process.exit(1);
});
