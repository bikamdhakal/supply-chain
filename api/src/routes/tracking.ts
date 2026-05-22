/**
 * api/src/routes/tracking.ts
 *
 * POST /products/:productId/checkpoints  — add a tracking checkpoint
 * GET  /products/:productId/history      — get full tracking timeline
 */

import { FastifyInstance } from 'fastify';
import { ethers }          from 'ethers';

import {
  getContract, keyForRole, parseEvent,
  formatCheckpoint, TRACKING_STATUS,
} from '../blockchain/client';
import { db }                  from '../blockchain/db';
import { AddCheckpointSchema } from '../schemas';

export async function trackingRoutes(app: FastifyInstance) {

  // ── POST /products/:productId/checkpoints ──────────────────────
  app.post<{ Params: { productId: string } }>(
    '/products/:productId/checkpoints',
    async (req, reply) => {
      const { productId } = req.params;
      if (!/^0x[0-9a-fA-F]{64}$/.test(productId)) {
        return reply.status(400).send({ error: 'Invalid productId format' });
      }

      const body = AddCheckpointSchema.safeParse(req.body);
      if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

      const { status, location, notes, signerRole } = body.data;

      try {
        const privateKey = keyForRole(signerRole);
        const contract   = getContract(privateKey);

        const tx      = await contract.addCheckpoint(
          productId,
          TRACKING_STATUS[status],
          location,
          notes,
        );
        const receipt = await tx.wait();

        const event = parseEvent(receipt, 'CheckpointAdded');
        if (!event) throw new Error('CheckpointAdded event not found');

        const checkpointId = ethers.hexlify(event.args.checkpointId);
        const actorId      = ethers.hexlify(event.args.actorId);

        // Mirror to Postgres
        await db.checkpoint.upsert({
          where:  { id: checkpointId },
          update: {},
          create: {
            id: checkpointId,
            productId,
            actorId,
            status:    status as any,
            location,
            notes:     notes || null,
            timestamp: new Date(),
          },
        });

        return reply.status(201).send({ checkpointId, txHash: receipt.hash });
      } catch (err: any) {
        req.log.error(err);
        return reply.status(500).send({ error: err.message });
      }
    }
  );

  // ── GET /products/:productId/history ───────────────────────────
  app.get<{ Params: { productId: string } }>(
    '/products/:productId/history',
    async (req, reply) => {
      const { productId } = req.params;
      if (!/^0x[0-9a-fA-F]{64}$/.test(productId)) {
        return reply.status(400).send({ error: 'Invalid productId format' });
      }

      try {
        // Read from chain (source of truth)
        const rawHistory = await getContract().getProductHistory(productId);

        if (!rawHistory.length) {
          return reply.status(404).send({ error: 'No history found — product may not exist' });
        }

        const history = rawHistory.map(formatCheckpoint);

        return reply.send({ productId, count: history.length, history });
      } catch (err: any) {
        return reply.status(500).send({ error: err.message });
      }
    }
  );
}
