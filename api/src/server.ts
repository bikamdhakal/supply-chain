/**
 * api/src/server.ts
 * Entry point — builds and starts the Fastify server.
 *
 * Run dev:   npm run api:dev
 * Run prod:  npm run api:build && npm run api:start
 */

import Fastify          from 'fastify';
import cors             from '@fastify/cors';
import helmet           from '@fastify/helmet';
import rateLimit        from '@fastify/rate-limit';
import swagger          from '@fastify/swagger';
import swaggerUi        from '@fastify/swagger-ui';

import { config, isDev } from './config';
import { actorRoutes }   from './routes/actors';
import { productRoutes } from './routes/products';
import { trackingRoutes } from './routes/tracking';
import { certificateRoutes } from './routes/certificates';
import { qrRoutes }       from './routes/qr';
import { healthRoutes }  from './routes/health';

// ── Build the app ──────────────────────────────────────────────

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: isDev ? 'info' : 'warn',
      transport: isDev
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
    },
  });

  // ── Security plugins ─────────────────────────────────────────
  await app.register(helmet, { contentSecurityPolicy: false });

  await app.register(cors, {
    origin: isDev ? '*' : (process.env.ALLOWED_ORIGINS ?? '').split(','),
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  });

  await app.register(rateLimit, {
    max:        100,
    timeWindow: '1 minute',
  });

  // ── API Docs (Swagger) ───────────────────────────────────────
  await app.register(swagger, {
    openapi: {
      info: {
        title:       'Nepal Supply Chain API',
        description: 'Blockchain-backed supply chain tracking for Nepal. Built on Quorum.',
        version:     '1.0.0',
      },
      tags: [
        { name: 'actors',       description: 'Supply chain participants' },
        { name: 'products',     description: 'Product registry' },
        { name: 'tracking',     description: 'Checkpoint tracking' },
        { name: 'certificates', description: 'Quality certificates' },
        { name: 'qr',           description: 'QR codes for product tracking' },
        { name: 'system',       description: 'Health & status' },
      ],
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig:    { deepLinking: true },
  });

  // ── Routes ───────────────────────────────────────────────────
  const prefix = config.API_PREFIX;

  await app.register(healthRoutes,      { prefix });
  await app.register(actorRoutes,       { prefix });
  await app.register(productRoutes,     { prefix });
  await app.register(trackingRoutes,    { prefix });
  await app.register(certificateRoutes, { prefix });
  await app.register(qrRoutes,          { prefix });

  // ── Global error handler ─────────────────────────────────────
  app.setErrorHandler((error, _req, reply) => {
    app.log.error(error);
    reply.status(error.statusCode ?? 500).send({
      error:   error.name,
      message: error.message,
    });
  });

  // ── 404 handler ──────────────────────────────────────────────
  app.setNotFoundHandler((_req, reply) => {
    reply.status(404).send({ error: 'Not Found', message: 'Route does not exist' });
  });

  return app;
}

// ── Start ──────────────────────────────────────────────────────

async function start() {
  const app = await buildApp();

  try {
    await app.listen({ port: config.PORT, host: config.HOST });
    console.log(`\n🚀 Nepal Supply Chain API running`);
    console.log(`   http://localhost:${config.PORT}${config.API_PREFIX}`);
    console.log(`   http://localhost:${config.PORT}/docs\n`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
