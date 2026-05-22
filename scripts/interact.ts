/**
 * interact.ts — Full supply chain demo (farm → shelf)
 * Run: npx hardhat run scripts/interact.ts --network quorum_local
 *
 * Simulates:
 *  1. Four actors register (farmer, distributor, customs, auditor)
 *  2. Owner verifies all actors
 *  3. Farmer creates a product (Jumla Apple)
 *  4. Distributor logs IN_TRANSIT checkpoint
 *  5. Customs logs CUSTOMS_CLEARED checkpoint
 *  6. Auditor issues FOOD_SAFETY certificate
 *  7. Full history is queried and printed
 */

import { ethers } from 'hardhat';
import * as fs from 'fs';
import * as path from 'path';

// ── helpers ──────────────────────────────────────────────────────

const fmt = (label: string, value: unknown) =>
  console.log(`  ${label.padEnd(22)} ${value}`);

const bytes32ToStr = (b: string) =>
  b.slice(0, 10) + '…' + b.slice(-6);

const STATUS_LABELS = [
  'HARVESTED', 'PROCESSED', 'IN_TRANSIT',
  'AT_WAREHOUSE', 'CUSTOMS_CLEARED', 'AT_RETAILER', 'SOLD',
];

const CERT_LABELS = [
  'ORGANIC', 'FOOD_SAFETY', 'CUSTOMS_CLEARANCE', 'COLD_CHAIN', 'FAIR_TRADE',
];

// ── main ─────────────────────────────────────────────────────────

async function main() {
  // Load deployed contract address
  const deployedPath = path.join(__dirname, '..', 'deployed.json');
  if (!fs.existsSync(deployedPath)) {
    throw new Error('Run deploy.ts first — deployed.json not found.');
  }
  const { address } = JSON.parse(fs.readFileSync(deployedPath, 'utf8'));

  // Signers (Hardhat provides test accounts in local mode)
  const [owner, farmerSigner, distributorSigner, customsSigner, auditorSigner] =
    await ethers.getSigners();

  const Contract = await ethers.getContractFactory('SupplyChainMVP');
  const sc = Contract.attach(address);

  console.log('\n══════════════════════════════════════════════');
  console.log(' Nepal Supply Chain MVP — Demo Run');
  console.log('══════════════════════════════════════════════\n');

  // ── Step 1: Register actors ────────────────────────────────────
  console.log('── 1. Registering actors ──────────────────────');

  const actors = [
    { signer: farmerSigner,      name: 'Ram Bahadur Thapa',     location: 'Jumla, Karnali Province',      role: 0 }, // FARMER
    { signer: distributorSigner, name: 'Himalayan Traders Pvt', location: 'Kathmandu, Bagmati Province',   role: 2 }, // DISTRIBUTOR
    { signer: customsSigner,     name: 'Nepal Customs Office',  location: 'Birgunj, Madhesh Province',     role: 4 }, // CUSTOMS
    { signer: auditorSigner,     name: 'DFTQC Nepal',           location: 'Kathmandu, Bagmati Province',   role: 5 }, // AUDITOR
  ];

  const actorIds: Record<string, string> = {};

  for (const a of actors) {
    const tx = await (sc.connect(a.signer) as any).registerActor(a.name, a.location, a.role);
    const receipt = await tx.wait();

    // Parse ActorRegistered event
    const iface = Contract.interface;
    const log = receipt.logs
      .map((l: any) => { try { return iface.parseLog(l); } catch { return null; } })
      .find((l: any) => l?.name === 'ActorRegistered');

    const actorId: string = log?.args.actorId;
    actorIds[a.name] = actorId;
    fmt(`Registered (${['FARMER','','DISTRIBUTOR','','CUSTOMS','AUDITOR'][a.role]})`, a.name);
    fmt('  actorId', bytes32ToStr(actorId));
  }

  // ── Step 2: Owner verifies all actors ─────────────────────────
  console.log('\n── 2. Verifying actors (owner) ────────────────');
  for (const [name, actorId] of Object.entries(actorIds)) {
    await (sc.connect(owner) as any).verifyActor(actorId);
    fmt('Verified', name);
  }

  // ── Step 3: Farmer creates product ────────────────────────────
  console.log('\n── 3. Farmer creates product ──────────────────');

  // metaHash = IPFS CID as bytes32 (in production, upload JSON to IPFS first)
  const metaHash = ethers.encodeBytes32String('QmJumlaApple2024Meta');

  const createTx = await (sc.connect(farmerSigner) as any).createProduct(
    'Jumla Apple',                   // name
    0,                               // AGRICULTURE
    'Jumla, Karnali Province',       // origin
    500,                             // quantity
    'kg',                            // unit
    metaHash,
  );
  const createReceipt = await createTx.wait();

  const createLog = createReceipt.logs
    .map((l: any) => { try { return Contract.interface.parseLog(l); } catch { return null; } })
    .find((l: any) => l?.name === 'ProductCreated');

  const productId: string = createLog?.args.productId;
  fmt('Product created', 'Jumla Apple (500 kg)');
  fmt('productId', bytes32ToStr(productId));
  fmt('Auto-checkpoint', 'HARVESTED ✓');

  // ── Step 4: Distributor logs IN_TRANSIT ───────────────────────
  console.log('\n── 4. Distributor — IN_TRANSIT ────────────────');
  await (sc.connect(distributorSigner) as any).addCheckpoint(
    productId,
    2,                                    // IN_TRANSIT
    'Surkhet–Kathmandu Highway, Dailekh', // location
    'Loaded on refrigerated truck. Temp: 4°C',
  );
  fmt('Checkpoint added', 'IN_TRANSIT');
  fmt('Location', 'Surkhet–Kathmandu Highway');

  // ── Step 5: Customs logs clearance ────────────────────────────
  console.log('\n── 5. Customs — CUSTOMS_CLEARED ───────────────');
  await (sc.connect(customsSigner) as any).addCheckpoint(
    productId,
    4,                               // CUSTOMS_CLEARED
    'Birgunj Customs Office',
    'Cleared. Invoice #NP-2024-8821',
  );
  fmt('Checkpoint added', 'CUSTOMS_CLEARED');
  fmt('Location', 'Birgunj Customs Office');

  // ── Step 6: Auditor issues food safety certificate ─────────────
  console.log('\n── 6. Auditor — FOOD_SAFETY certificate ───────');

  const ninetyDays = Math.floor(Date.now() / 1000) + 90 * 24 * 60 * 60;
  const docHash    = ethers.encodeBytes32String('QmFoodSafetyCert2024');

  const certTx = await (sc.connect(auditorSigner) as any).issueCertificate(
    productId,
    1,           // FOOD_SAFETY
    ninetyDays,  // expires in 90 days
    docHash,
  );
  const certReceipt = await certTx.wait();

  const certLog = certReceipt.logs
    .map((l: any) => { try { return Contract.interface.parseLog(l); } catch { return null; } })
    .find((l: any) => l?.name === 'CertificateIssued');

  const certId: string = certLog?.args.certId;
  fmt('Certificate issued', 'FOOD_SAFETY');
  fmt('certId', bytes32ToStr(certId));
  fmt('Expires', new Date(ninetyDays * 1000).toDateString());

  // ── Step 7: Query — full product history ──────────────────────
  console.log('\n── 7. Full product history (on-chain query) ───');
  const history = await (sc as any).getProductHistory(productId);

  history.forEach((cp: any, i: number) => {
    console.log(`\n  Checkpoint #${i + 1}`);
    fmt('  status',    STATUS_LABELS[Number(cp.status)]);
    fmt('  location',  cp.location);
    fmt('  timestamp', new Date(Number(cp.timestamp) * 1000).toLocaleString());
    fmt('  notes',     cp.notes);
  });

  // ── Step 8: Query — certificates ──────────────────────────────
  console.log('\n── 8. Product certificates ────────────────────');
  const certs = await (sc as any).getProductCertificates(productId);

  certs.forEach((cert: any) => {
    fmt('certType',  CERT_LABELS[Number(cert.certType)]);
    fmt('isValid',   cert.isValid ? '✅ valid' : '❌ revoked');
    fmt('expiresAt', new Date(Number(cert.expiresAt) * 1000).toDateString());
  });

  console.log('\n══════════════════════════════════════════════');
  console.log(' Demo complete. Product ID for your QR code:');
  console.log(' ' + productId);
  console.log('══════════════════════════════════════════════\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
