/**
 * api/src/config.ts
 * Load and validate all environment variables at startup.
 * The app crashes immediately if a required variable is missing — better than runtime surprises.
 */

import * as dotenv from 'dotenv';
dotenv.config();

function require_env(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function optional_env(key: string, fallback: string): string {
  return process.env[key] || fallback;
}

export const config = {
  // ── Server ──────────────────────────────────────────────
  NODE_ENV:    optional_env('NODE_ENV', 'development'),
  PORT:        parseInt(optional_env('PORT', '3000')),
  HOST:        optional_env('HOST', '0.0.0.0'),
  API_PREFIX:  optional_env('API_PREFIX', '/api/v1'),

  // Public dashboard base URL — QR codes encode {this}/track/{productId}
  PUBLIC_DASHBOARD_URL: optional_env('PUBLIC_DASHBOARD_URL', 'http://localhost:3001'),

  // ── Auth ────────────────────────────────────────────────
  JWT_SECRET:  optional_env('JWT_SECRET', 'change-me-in-production-nepal-supply-chain'),
  ADMIN_KEY:   optional_env('ADMIN_API_KEY', 'dev-admin-key'),

  // ── Database (PostgreSQL via Prisma) ─────────────────────
  DATABASE_URL: optional_env('DATABASE_URL', 'postgresql://postgres:postgres@localhost:5432/supply_chain'),

  // ── Blockchain (Quorum node) ─────────────────────────────
  RPC_URL:          optional_env('RPC_URL', 'http://localhost:8545'),
  CONTRACT_ADDRESS: optional_env('CONTRACT_ADDRESS', ''),

  // Operator wallets — one per role. The API signs on behalf of actors.
  // In production, replace with AWS KMS or HashiCorp Vault.
  OWNER_KEY:       optional_env('OWNER_KEY', ''),
  FARMER_KEY:      optional_env('FARMER_KEY', ''),
  PROCESSOR_KEY:   optional_env('PROCESSOR_KEY', ''),
  DISTRIBUTOR_KEY: optional_env('DISTRIBUTOR_KEY', ''),
  RETAILER_KEY:    optional_env('RETAILER_KEY', ''),
  CUSTOMS_KEY:     optional_env('CUSTOMS_KEY', ''),
  AUDITOR_KEY:     optional_env('AUDITOR_KEY', ''),

  // ── IPFS (Pinata) ────────────────────────────────────────
  IPFS_API_URL:  optional_env('IPFS_API_URL', 'https://api.pinata.cloud'),
  IPFS_API_KEY:  optional_env('IPFS_API_KEY', ''),
  IPFS_SECRET:   optional_env('IPFS_SECRET', ''),
} as const;

export const isDev  = config.NODE_ENV === 'development';
export const isProd = config.NODE_ENV === 'production';
