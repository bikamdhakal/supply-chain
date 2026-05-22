/**
 * api/src/routes/qr.ts
 *
 * GET /products/:productId/qr — QR code that links to the public tracking page.
 *
 * The QR encodes:  {PUBLIC_DASHBOARD_URL}/track/{productId}
 * Printed on a product label, scanning it opens the full provenance timeline.
 *
 * Query params:
 *   format  png (default) | svg | json
 *   size    pixel width of the image, clamped 64–1024 (default 320)
 */

import { FastifyInstance } from 'fastify';
import QRCode               from 'qrcode';

import { getContract } from '../blockchain/client';
import { config }      from '../config';

export async function qrRoutes(app: FastifyInstance) {

  // ── GET /products/:productId/qr ────────────────────────────────
  app.get<{
    Params:      { productId: string };
    Querystring: { format?: string; size?: string };
  }>('/products/:productId/qr', async (req, reply) => {
    const { productId } = req.params;
    if (!/^0x[0-9a-fA-F]{64}$/.test(productId)) {
      return reply.status(400).send({ error: 'Invalid productId format' });
    }

    // Confirm the product exists on-chain before minting a QR for it
    try {
      const product = await getContract().products(productId);
      if (!product.exists) {
        return reply.status(404).send({ error: 'Product not found' });
      }
    } catch (err: any) {
      req.log.error(err);
      return reply.status(502).send({ error: `Chain read failed: ${err.message}` });
    }

    const trackUrl = `${config.PUBLIC_DASHBOARD_URL}/track/${productId}`;
    const format   = (req.query.format ?? 'png').toLowerCase();
    const size     = clampSize(req.query.size);

    try {
      if (format === 'svg') {
        const svg = await QRCode.toString(trackUrl, { type: 'svg', width: size, margin: 2 });
        return reply
          .header('Content-Type', 'image/svg+xml')
          .header('Cache-Control', 'public, max-age=86400')
          .send(svg);
      }

      if (format === 'json') {
        const dataUrl = await QRCode.toDataURL(trackUrl, { width: size, margin: 2 });
        return reply.send({ productId, trackUrl, size, dataUrl });
      }

      // default: raw PNG image — drop straight into an <img src>
      const png = await QRCode.toBuffer(trackUrl, { type: 'png', width: size, margin: 2 });
      return reply
        .header('Content-Type', 'image/png')
        .header('Cache-Control', 'public, max-age=86400')
        .send(png);
    } catch (err: any) {
      req.log.error(err);
      return reply.status(500).send({ error: err.message });
    }
  });
}

/** Keep the QR image size sane: 64–1024 px, default 320. */
function clampSize(raw?: string): number {
  const n = parseInt(raw ?? '', 10);
  if (Number.isNaN(n)) return 320;
  return Math.min(Math.max(n, 64), 1024);
}
