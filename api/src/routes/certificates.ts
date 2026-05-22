/**
 * api/src/routes/certificates.ts
 *
 * POST   /products/:productId/certificates         — issue a certificate
 * GET    /products/:productId/certificates         — list all certificates
 * DELETE /certificates/:certId                     — revoke a certificate (admin)
 * GET    /certificates/:certId/valid               — check if valid
 */

import { FastifyInstance } from 'fastify';
import { ethers }          from 'ethers';

import {
  getContract, keyForRole, parseEvent,
  formatCertificate, CERT_TYPE,
} from '../blockchain/client';
import { db }                from '../blockchain/db';
import {
  IssueCertSchema,
  RevokeCertSchema,
} from '../schemas';
import { requireAdminKey } from '../middleware/auth';

export async function certificateRoutes(app: FastifyInstance) {

  // ── POST /products/:productId/certificates ─────────────────────
  app.post<{ Params: { productId: string } }>(
    '/products/:productId/certificates',
    { preHandler: requireAdminKey },
    async (req, reply) => {
      const { productId } = req.params;
      if (!/^0x[0-9a-fA-F]{64}$/.test(productId)) {
        return reply.status(400).send({ error: 'Invalid productId format' });
      }

      const body = IssueCertSchema.safeParse(req.body);
      if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

      const { certType, expiresAt, docHash } = body.data;

      // Convert ISO date string → unix timestamp; 0 = no expiry
      const expiresAtUnix = expiresAt
        ? Math.floor(new Date(expiresAt).getTime() / 1000)
        : 0;

      const hash = docHash ?? ethers.ZeroHash;

      try {
        const contract = getContract(keyForRole('AUDITOR'));

        const tx      = await contract.issueCertificate(
          productId,
          CERT_TYPE[certType],
          expiresAtUnix,
          hash,
        );
        const receipt = await tx.wait();

        const event = parseEvent(receipt, 'CertificateIssued');
        if (!event) throw new Error('CertificateIssued event not found');

        const certId   = ethers.hexlify(event.args.certId);
        const issuedBy = ethers.hexlify(event.args.issuedBy);

        // Mirror to Postgres
        await db.certificate.upsert({
          where:  { id: certId },
          update: {},
          create: {
            id:        certId,
            productId,
            issuedById: issuedBy,
            certType:  certType as any,
            issuedAt:  new Date(),
            expiresAt: expiresAt ? new Date(expiresAt) : null,
            isValid:   true,
            docHash:   docHash ?? null,
          },
        });

        return reply.status(201).send({ certId, txHash: receipt.hash });
      } catch (err: any) {
        req.log.error(err);
        return reply.status(500).send({ error: err.message });
      }
    }
  );

  // ── GET /products/:productId/certificates ──────────────────────
  app.get<{ Params: { productId: string } }>(
    '/products/:productId/certificates',
    async (req, reply) => {
      const { productId } = req.params;
      if (!/^0x[0-9a-fA-F]{64}$/.test(productId)) {
        return reply.status(400).send({ error: 'Invalid productId format' });
      }

      try {
        const rawCerts = await getContract().getProductCertificates(productId);
        const certs    = rawCerts.map(formatCertificate);
        return reply.send({ productId, count: certs.length, certificates: certs });
      } catch (err: any) {
        return reply.status(500).send({ error: err.message });
      }
    }
  );

  // ── DELETE /certificates/:certId ───────────────────────────────
  app.delete<{ Params: { certId: string } }>(
    '/certificates/:certId',
    { preHandler: requireAdminKey },
    async (req, reply) => {
      const { certId } = req.params;
      if (!/^0x[0-9a-fA-F]{64}$/.test(certId)) {
        return reply.status(400).send({ error: 'Invalid certId format' });
      }

      const body = RevokeCertSchema.safeParse(req.body ?? {});
      if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

      try {
        const contract = getContract(keyForRole(body.data.signerRole));
        const tx       = await contract.revokeCertificate(certId);
        const receipt  = await tx.wait();

        await db.certificate.update({
          where: { id: certId },
          data:  { isValid: false },
        });

        return reply.send({ certId, txHash: receipt.hash, revoked: true });
      } catch (err: any) {
        return reply.status(500).send({ error: err.message });
      }
    }
  );

  // ── GET /certificates/:certId/valid ────────────────────────────
  app.get<{ Params: { certId: string } }>(
    '/certificates/:certId/valid',
    async (req, reply) => {
      const { certId } = req.params;
      if (!/^0x[0-9a-fA-F]{64}$/.test(certId)) {
        return reply.status(400).send({ error: 'Invalid certId format' });
      }

      try {
        const isValid = await getContract().isCertificateValid(certId);
        return reply.send({ certId, isValid });
      } catch (err: any) {
        return reply.status(500).send({ error: err.message });
      }
    }
  );
}
