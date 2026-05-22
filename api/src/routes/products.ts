/**
 * api/src/routes/products.ts
 *
 * POST /products           — create a new product on-chain
 * GET  /products/:productId — get product details
 */

import { FastifyInstance } from 'fastify';
import { ethers }          from 'ethers';

import {
  getContract, keyForRole, parseEvent,
  formatProduct, PRODUCT_CATEGORY,
} from '../blockchain/client';
import { db }                  from '../blockchain/db';
import { CreateProductSchema } from '../schemas';

export async function productRoutes(app: FastifyInstance) {

  // ── POST /products ─────────────────────────────────────────────
  app.post('/products', async (req, reply) => {
    const body = CreateProductSchema.safeParse(req.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const { name, category, origin, quantity, unit, metaHash, signerRole } = body.data;

    try {
      const privateKey = keyForRole(signerRole);
      const contract   = getContract(privateKey);

      // If no metaHash provided, use zero bytes32
      const hash = metaHash ?? ethers.ZeroHash;

      const tx      = await contract.createProduct(
        name,
        PRODUCT_CATEGORY[category],
        origin,
        quantity,
        unit,
        hash,
      );
      const receipt = await tx.wait();

      const event = parseEvent(receipt, 'ProductCreated');
      if (!event) throw new Error('ProductCreated event not found');

      const productId = ethers.hexlify(event.args.productId);
      const createdBy = ethers.hexlify(event.args.createdBy);

      // Mirror to Postgres
      await db.product.upsert({
        where:  { id: productId },
        update: {},
        create: {
          id:          productId,
          name,
          category:    category as any,
          origin,
          createdById: createdBy,
          quantity,
          unit,
          metaHash:    metaHash ?? null,
          createdAt:   new Date(),
        },
      });

      // Also mirror the auto-generated HARVESTED checkpoint
      const cpEvent = parseEvent(receipt, 'CheckpointAdded');
      if (cpEvent) {
        const cpId = ethers.hexlify(cpEvent.args.checkpointId);
        await db.checkpoint.upsert({
          where:  { id: cpId },
          update: {},
          create: {
            id:        cpId,
            productId,
            actorId:   createdBy,
            status:    'HARVESTED',
            location:  origin,
            notes:     'Product created',
            timestamp: new Date(),
          },
        });
      }

      return reply.status(201).send({ productId, txHash: receipt.hash });
    } catch (err: any) {
      req.log.error(err);
      return reply.status(500).send({ error: err.message });
    }
  });

  // ── GET /products ──────────────────────────────────────────────
  // List all products from the Postgres mirror (newest first).
  app.get('/products', async (req, reply) => {
    try {
      const rows = await db.product.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          createdBy:   { select: { name: true, role: true } },
          checkpoints: { orderBy: { timestamp: 'desc' }, take: 1 },
          _count:      { select: { checkpoints: true, certificates: true } },
        },
      });

      const products = rows.map((p) => ({
        productId:        p.id,
        name:             p.name,
        category:         p.category,
        origin:           p.origin,
        quantity:         p.quantity,
        unit:             p.unit,
        createdAt:        p.createdAt.toISOString(),
        createdByName:    p.createdBy?.name ?? null,
        latestStatus:     p.checkpoints[0]?.status ?? null,
        checkpointCount:  p._count.checkpoints,
        certificateCount: p._count.certificates,
      }));

      return reply.send({ count: products.length, products });
    } catch (err: any) {
      req.log.error(err);
      return reply.status(500).send({ error: err.message });
    }
  });

  // ── GET /products/:productId ────────────────────────────────────
  app.get<{ Params: { productId: string } }>('/products/:productId', async (req, reply) => {
    const { productId } = req.params;

    if (!/^0x[0-9a-fA-F]{64}$/.test(productId)) {
      return reply.status(400).send({ error: 'Invalid productId format' });
    }

    try {
      const raw = await getContract().products(productId);
      if (!raw.exists) return reply.status(404).send({ error: 'Product not found' });
      return reply.send(formatProduct(raw));
    } catch (err: any) {
      return reply.status(500).send({ error: err.message });
    }
  });
}
