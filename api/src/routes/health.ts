/**
 * api/src/routes/health.ts
 *
 * GET /health — liveness probe (load balancer / Docker health check)
 * GET /status — readiness probe (checks chain + DB connectivity)
 */

import { FastifyInstance } from 'fastify';
import { getProvider, getContract } from '../blockchain/client';
import { db }  from '../blockchain/db';
import { config } from '../config';

export async function healthRoutes(app: FastifyInstance) {

  app.get('/health', async (_req, reply) => {
    return reply.send({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/status', async (_req, reply) => {
    const checks: Record<string, 'ok' | 'error'> = {};

    // Chain connectivity
    try {
      const network = await getProvider().getNetwork();
      checks.blockchain = 'ok';
      checks.chainId    = String(network.chainId) as any;
    } catch {
      checks.blockchain = 'error';
    }

    // Contract deployed
    try {
      const code = await getProvider().getCode(config.CONTRACT_ADDRESS);
      checks.contract = code !== '0x' ? 'ok' : 'error';
    } catch {
      checks.contract = 'error';
    }

    // Database
    try {
      await db.$queryRaw`SELECT 1`;
      checks.database = 'ok';
    } catch {
      checks.database = 'error';
    }

    const allOk   = Object.values(checks).every((v) => v === 'ok' || !['ok','error'].includes(v as string) || v === 'ok');
    const healthy = checks.blockchain === 'ok' && checks.database === 'ok';

    return reply.status(healthy ? 200 : 503).send({
      healthy,
      checks,
      version: process.env.npm_package_version ?? '1.0.0',
    });
  });
}
