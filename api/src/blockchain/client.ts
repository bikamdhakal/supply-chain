/**
 * api/src/blockchain/client.ts
 *
 * Manages the connection to the Quorum node and provides:
 *  - A read-only provider for view calls
 *  - A signed contract instance for each actor role
 *  - Helpers for parsing events and formatting blockchain values
 */

import { ethers } from 'ethers';
import { config }  from '../config';
import { SUPPLY_CHAIN_ABI } from './abi';

// ── Enum maps (mirror the Solidity enums) ──────────────────────

export const ACTOR_ROLE: Record<string, number> = {
  FARMER: 0, PROCESSOR: 1, DISTRIBUTOR: 2,
  RETAILER: 3, CUSTOMS: 4, AUDITOR: 5,
};
export const ROLE_NAME: Record<number, string> = Object.fromEntries(
  Object.entries(ACTOR_ROLE).map(([k, v]) => [v, k])
);

export const PRODUCT_CATEGORY: Record<string, number> = {
  AGRICULTURE: 0, LIVESTOCK: 1, TEXTILE: 2, HANDICRAFT: 3, MEDICINE: 4,
};
export const CATEGORY_NAME: Record<number, string> = Object.fromEntries(
  Object.entries(PRODUCT_CATEGORY).map(([k, v]) => [v, k])
);

export const TRACKING_STATUS: Record<string, number> = {
  HARVESTED: 0, PROCESSED: 1, IN_TRANSIT: 2, AT_WAREHOUSE: 3,
  CUSTOMS_CLEARED: 4, AT_RETAILER: 5, SOLD: 6,
};
export const STATUS_NAME: Record<number, string> = Object.fromEntries(
  Object.entries(TRACKING_STATUS).map(([k, v]) => [v, k])
);

export const CERT_TYPE: Record<string, number> = {
  ORGANIC: 0, FOOD_SAFETY: 1, CUSTOMS_CLEARANCE: 2, COLD_CHAIN: 3, FAIR_TRADE: 4,
};
export const CERT_TYPE_NAME: Record<number, string> = Object.fromEntries(
  Object.entries(CERT_TYPE).map(([k, v]) => [v, k])
);

// ── Provider & wallets ─────────────────────────────────────────

let _provider: ethers.JsonRpcProvider | null = null;

export function getProvider(): ethers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.JsonRpcProvider(config.RPC_URL);
  }
  return _provider;
}

const _walletCache = new Map<string, ethers.Wallet>();

function getWallet(privateKey: string): ethers.Wallet {
  if (!_walletCache.has(privateKey)) {
    _walletCache.set(privateKey, new ethers.Wallet(privateKey, getProvider()));
  }
  return _walletCache.get(privateKey)!;
}

/**
 * Returns a contract instance signed by the appropriate role wallet.
 * Read-only calls (view functions) use roleKey = undefined — they use the provider directly.
 */
export function getContract(privateKey?: string): ethers.Contract {
  const runner = privateKey ? getWallet(privateKey) : getProvider();
  return new ethers.Contract(config.CONTRACT_ADDRESS, SUPPLY_CHAIN_ABI, runner);
}

/**
 * Map a role string to its environment private key.
 */
export function keyForRole(role: string): string {
  const map: Record<string, string> = {
    OWNER:       config.OWNER_KEY,
    FARMER:      config.FARMER_KEY,
    PROCESSOR:   config.PROCESSOR_KEY,
    DISTRIBUTOR: config.DISTRIBUTOR_KEY,
    RETAILER:    config.RETAILER_KEY,
    CUSTOMS:     config.CUSTOMS_KEY,
    AUDITOR:     config.AUDITOR_KEY,
  };
  const key = map[role.toUpperCase()];
  if (!key) throw new Error(`No wallet configured for role: ${role}`);
  return key;
}

// ── Event parsing helpers ──────────────────────────────────────

export function parseEvent(
  receipt: ethers.TransactionReceipt,
  eventName: string
): ethers.LogDescription | null {
  const iface = new ethers.Interface(SUPPLY_CHAIN_ABI);
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog({ topics: [...log.topics], data: log.data });
      if (parsed?.name === eventName) return parsed;
    } catch { /* skip unrecognised logs */ }
  }
  return null;
}

// ── Value formatters ───────────────────────────────────────────

/** Convert a bytes32 value to a hex string */
export const toHex = (b: ethers.BytesLike) => ethers.hexlify(b);

/** Convert unix timestamp (bigint) to ISO string */
export const toISO = (ts: bigint) => new Date(Number(ts) * 1000).toISOString();

/** Format an on-chain actor tuple into a plain API object */
export function formatActor(raw: any) {
  return {
    actorId:      toHex(raw.actorId),
    wallet:       raw.wallet,
    name:         raw.name,
    location:     raw.location,
    role:         ROLE_NAME[Number(raw.role)] ?? String(raw.role),
    isVerified:   raw.isVerified,
    registeredAt: toISO(raw.registeredAt),
  };
}

/** Format an on-chain product tuple */
export function formatProduct(raw: any) {
  return {
    productId:  toHex(raw.productId),
    name:       raw.name,
    category:   CATEGORY_NAME[Number(raw.category)] ?? String(raw.category),
    origin:     raw.origin,
    createdBy:  toHex(raw.createdBy),
    quantity:   Number(raw.quantity),
    unit:       raw.unit,
    createdAt:  toISO(raw.createdAt),
    metaHash:   toHex(raw.metaHash),
  };
}

/** Format an on-chain checkpoint tuple */
export function formatCheckpoint(raw: any) {
  return {
    checkpointId: toHex(raw.checkpointId),
    productId:    toHex(raw.productId),
    actorId:      toHex(raw.actorId),
    status:       STATUS_NAME[Number(raw.status)] ?? String(raw.status),
    location:     raw.location,
    timestamp:    toISO(raw.timestamp),
    notes:        raw.notes,
  };
}

/** Format an on-chain certificate tuple */
export function formatCertificate(raw: any) {
  return {
    certId:    toHex(raw.certId),
    productId: toHex(raw.productId),
    issuedBy:  toHex(raw.issuedBy),
    certType:  CERT_TYPE_NAME[Number(raw.certType)] ?? String(raw.certType),
    issuedAt:  toISO(raw.issuedAt),
    expiresAt: Number(raw.expiresAt) === 0 ? null : toISO(raw.expiresAt),
    isValid:   raw.isValid,
    docHash:   toHex(raw.docHash),
  };
}
