/**
 * api/src/middleware/auth.ts
 *
 * Simple API-key guard for admin endpoints (verifyActor, revokeCert).
 * In production: replace with multi-sig wallet verification or OAuth.
 */

import { FastifyRequest, FastifyReply } from 'fastify';
import { config } from '../config';

export async function requireAdminKey(req: FastifyRequest, reply: FastifyReply) {
  const key = req.headers['x-admin-key'];
  if (!key || key !== config.ADMIN_KEY) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Valid x-admin-key header required for this endpoint',
    });
  }
}
