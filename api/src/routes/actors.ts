/**
 * api/src/routes/actors.ts
 *
 * POST /actors          — register a new actor on-chain
 * POST /actors/verify   — verify an actor (admin only)
 * GET  /actors/:actorId — get actor by bytes32 ID
 * GET  /actors/wallet/:address — get actor by wallet address
 */

import { FastifyInstance } from 'fastify';
import { ethers }          from 'ethers';
import { z }               from 'zod';

import {
  getContract, keyForRole, parseEvent,
  formatActor, ACTOR_ROLE,
} from '../blockchain/client';
import { db }             from '../blockchain/db';
import {
  RegisterActorSchema,
  VerifyActorSchema,
} from '../schemas';
import { requireAdminKey } from '../middleware/auth';

export async function actorRoutes(app: FastifyInstance) {

  // ── POST /actors ───────────────────────────────────────────────
  app.post('/actors', async (req, reply) => {
    const body = RegisterActorSchema.safeParse(req.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const { name, location, role } = body.data;

    try {
      const privateKey = keyForRole(role);
      const contract   = getContract(privateKey);

      const tx      = await contract.registerActor(name, location, ACTOR_ROLE[role]);
      const receipt = await tx.wait();

      const event   = parseEvent(receipt, 'ActorRegistered');
      if (!event) throw new Error('ActorRegistered event not found in receipt');

      const actorId = ethers.hexlify(event.args.actorId);

      // Mirror to Postgres for fast queries
      await db.actor.upsert({
        where:  { id: actorId },
        update: {},
        create: {
          id:           actorId,
          wallet:       event.args.wallet,
          name,
          location,
          role:         role as any,
          isVerified:   false,
          registeredAt: new Date(),
        },
      });

      return reply.status(201).send({
        actorId,
        txHash: receipt.hash,
        message: `Actor registered. Awaiting admin verification.`,
      });
    } catch (err: any) {
      req.log.error(err);
      return reply.status(500).send({ error: err.message });
    }
  });

  // ── POST /actors/verify ────────────────────────────────────────
  app.post(
    '/actors/verify',
    { preHandler: requireAdminKey },
    async (req, reply) => {
      const body = VerifyActorSchema.safeParse(req.body);
      if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

      const { actorId } = body.data;

      try {
        const contract = getContract(keyForRole('OWNER'));
        const tx       = await contract.verifyActor(actorId);
        const receipt  = await tx.wait();

        await db.actor.update({
          where:  { id: actorId },
          data:   { isVerified: true },
        });

        return reply.send({ actorId, txHash: receipt.hash, verified: true });
      } catch (err: any) {
        req.log.error(err);
        return reply.status(500).send({ error: err.message });
      }
    }
  );

  // ── GET /actors ────────────────────────────────────────────────
  // List all registered actors from the Postgres mirror (newest first).
  app.get('/actors', async (req, reply) => {
    try {
      const rows = await db.actor.findMany({
        orderBy: { registeredAt: 'desc' },
        include: { _count: { select: { products: true } } },
      });

      const actors = rows.map((a) => ({
        actorId:      a.id,
        wallet:       a.wallet,
        name:         a.name,
        location:     a.location,
        role:         a.role,
        isVerified:   a.isVerified,
        registeredAt: a.registeredAt.toISOString(),
        productCount: a._count.products,
      }));

      return reply.send({ count: actors.length, actors });
    } catch (err: any) {
      req.log.error(err);
      return reply.status(500).send({ error: err.message });
    }
  });

  // ── GET /actors/:actorId ────────────────────────────────────────
  app.get<{ Params: { actorId: string } }>('/actors/:actorId', async (req, reply) => {
    const { actorId } = req.params;

    if (!/^0x[0-9a-fA-F]{64}$/.test(actorId)) {
      return reply.status(400).send({ error: 'Invalid actorId format' });
    }

    try {
      const raw = await getContract().actors(actorId);
      if (raw.actorId === ethers.ZeroHash) {
        return reply.status(404).send({ error: 'Actor not found' });
      }
      return reply.send(formatActor(raw));
    } catch (err: any) {
      return reply.status(500).send({ error: err.message });
    }
  });

  // ── GET /actors/wallet/:address ────────────────────────────────
  app.get<{ Params: { address: string } }>('/actors/wallet/:address', async (req, reply) => {
    const { address } = req.params;

    if (!ethers.isAddress(address)) {
      return reply.status(400).send({ error: 'Invalid Ethereum address' });
    }

    try {
      const raw = await getContract().getActorByWallet(address);
      if (raw.actorId === ethers.ZeroHash) {
        return reply.status(404).send({ error: 'No actor found for this wallet' });
      }
      return reply.send(formatActor(raw));
    } catch (err: any) {
      return reply.status(500).send({ error: err.message });
    }
  });
}
