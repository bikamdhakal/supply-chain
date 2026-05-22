/**
 * api/src/blockchain/abi.ts
 * Minimal ABI extracted from SupplyChainMVP.sol.
 * Full ABI lives in artifacts/ after `npm run compile`.
 */

export const SUPPLY_CHAIN_ABI = [
  // ── Actor Management ─────────────────────────────────────────
  'function registerActor(string name, string location, uint8 role) returns (bytes32)',
  'function verifyActor(bytes32 actorId)',
  // getActorByWallet is an explicit fn returning `Actor memory` — that IS a tuple.
  'function getActorByWallet(address wallet) view returns (tuple(bytes32 actorId, address wallet, string name, string location, uint8 role, bool isVerified, uint256 registeredAt))',
  // NOTE: auto-generated getters for public mappings of structs return the
  //       members FLAT (separate return values), NOT wrapped in a tuple.
  'function actors(bytes32) view returns (bytes32 actorId, address wallet, string name, string location, uint8 role, bool isVerified, uint256 registeredAt)',
  'function walletToActor(address) view returns (bytes32)',

  // ── Product Management ───────────────────────────────────────
  'function createProduct(string name, uint8 category, string origin, uint256 quantity, string unit, bytes32 metaHash) returns (bytes32)',
  // Public-mapping getter — flat return values (see actors note above).
  'function products(bytes32) view returns (bytes32 productId, string name, uint8 category, string origin, bytes32 createdBy, uint256 quantity, string unit, uint256 createdAt, bytes32 metaHash, bool exists)',

  // ── Checkpoints ──────────────────────────────────────────────
  'function addCheckpoint(bytes32 productId, uint8 status, string location, string notes) returns (bytes32)',
  'function getProductHistory(bytes32 productId) view returns (tuple(bytes32 checkpointId, bytes32 productId, bytes32 actorId, uint8 status, string location, uint256 timestamp, string notes)[])',
  'function latestCheckpoint(bytes32) view returns (bytes32)',

  // ── Certificates ─────────────────────────────────────────────
  'function issueCertificate(bytes32 productId, uint8 certType, uint256 expiresAt, bytes32 docHash) returns (bytes32)',
  'function revokeCertificate(bytes32 certId)',
  'function getProductCertificates(bytes32 productId) view returns (tuple(bytes32 certId, bytes32 productId, bytes32 issuedBy, uint8 certType, uint256 issuedAt, uint256 expiresAt, bool isValid, bytes32 docHash)[])',
  'function isCertificateValid(bytes32 certId) view returns (bool)',

  // ── Events ───────────────────────────────────────────────────
  'event ActorRegistered(bytes32 indexed actorId, address indexed wallet, uint8 role, string name)',
  'event ActorVerified(bytes32 indexed actorId, address verifiedBy)',
  'event ProductCreated(bytes32 indexed productId, bytes32 indexed createdBy, string name, uint8 category)',
  'event CheckpointAdded(bytes32 indexed checkpointId, bytes32 indexed productId, bytes32 indexed actorId, uint8 status, string location)',
  'event CertificateIssued(bytes32 indexed certId, bytes32 indexed productId, bytes32 indexed issuedBy, uint8 certType)',
  'event CertificateRevoked(bytes32 indexed certId, bytes32 revokedBy)',
] as const;
