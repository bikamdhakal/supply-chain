/**
 * api/src/schemas/index.ts
 * Zod schemas for request body validation.
 * These are the single source of truth for what the API accepts.
 */

import { z } from 'zod';

// ── Shared ─────────────────────────────────────────────────────

/** bytes32 as 0x-prefixed 66-char hex string */
const Bytes32 = z
  .string()
  .regex(/^0x[0-9a-fA-F]{64}$/, 'Must be a 0x-prefixed 32-byte hex string');

// ── Actor schemas ──────────────────────────────────────────────

export const RegisterActorSchema = z.object({
  name:     z.string().min(2).max(120),
  location: z.string().min(2).max(200),
  role: z.enum(['FARMER', 'PROCESSOR', 'DISTRIBUTOR', 'RETAILER', 'CUSTOMS', 'AUDITOR']),
});
export type RegisterActorInput = z.infer<typeof RegisterActorSchema>;

export const VerifyActorSchema = z.object({
  actorId: Bytes32,
});
export type VerifyActorInput = z.infer<typeof VerifyActorSchema>;

// ── Product schemas ────────────────────────────────────────────

export const CreateProductSchema = z.object({
  name:     z.string().min(2).max(120),
  category: z.enum(['AGRICULTURE', 'LIVESTOCK', 'TEXTILE', 'HANDICRAFT', 'MEDICINE']),
  origin:   z.string().min(2).max(200),
  quantity: z.number().int().positive(),
  unit:     z.string().min(1).max(20),
  metaHash: Bytes32.optional(),  // IPFS CID as bytes32; omit to use zero hash
  /** Role wallet that signs this transaction */
  signerRole: z.enum(['FARMER', 'PROCESSOR']).default('FARMER'),
});
export type CreateProductInput = z.infer<typeof CreateProductSchema>;

// ── Checkpoint schemas ─────────────────────────────────────────

export const AddCheckpointSchema = z.object({
  status: z.enum([
    'HARVESTED', 'PROCESSED', 'IN_TRANSIT',
    'AT_WAREHOUSE', 'CUSTOMS_CLEARED', 'AT_RETAILER', 'SOLD',
  ]),
  location:   z.string().min(2).max(200),
  notes:      z.string().max(500).optional().default(''),
  /** Which role wallet signs this checkpoint */
  signerRole: z.enum(['FARMER', 'PROCESSOR', 'DISTRIBUTOR', 'RETAILER', 'CUSTOMS', 'AUDITOR']),
});
export type AddCheckpointInput = z.infer<typeof AddCheckpointSchema>;

// ── Certificate schemas ────────────────────────────────────────

export const IssueCertSchema = z.object({
  certType: z.enum(['ORGANIC', 'FOOD_SAFETY', 'CUSTOMS_CLEARANCE', 'COLD_CHAIN', 'FAIR_TRADE']),
  /** ISO date string or null for no expiry */
  expiresAt: z.string().datetime().nullable().optional(),
  docHash:   Bytes32.optional(),
});
export type IssueCertInput = z.infer<typeof IssueCertSchema>;

export const RevokeCertSchema = z.object({
  signerRole: z.enum(['AUDITOR', 'OWNER']).default('AUDITOR'),
});
export type RevokeCertInput = z.infer<typeof RevokeCertSchema>;
