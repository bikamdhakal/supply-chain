<<<<<<< HEAD
# supply-chain
=======
# 🇳🇵 Nepal Supply Chain — Blockchain Platform

A full-stack blockchain supply chain tracking platform built for Nepal.
Tracks products from farm to shelf with an immutable on-chain audit trail.

```
Quorum (private EVM) ← smart contract
        ↑
  Fastify API (Node.js + TypeScript)
        ↑
  PostgreSQL (off-chain cache + analytics)
        ↑
  Your frontend / mobile app / QR scanner
```

---

## Project Structure

```
nepal-supply-chain/
├── contracts/
│   └── SupplyChainMVP.sol       ← Single deployable Solidity contract
├── scripts/
│   ├── deploy.ts                ← Deploy contract to Quorum
│   └── interact.ts              ← End-to-end demo (farm → shelf)
├── test/
│   └── SupplyChainMVP.test.ts  ← Contract unit tests
├── api/
│   └── src/
│       ├── server.ts            ← Fastify entry point
│       ├── config.ts            ← Env config
│       ├── blockchain/
│       │   ├── abi.ts           ← Contract ABI
│       │   ├── client.ts        ← ethers.js provider + formatters
│       │   └── db.ts            ← Prisma client singleton
│       ├── routes/
│       │   ├── actors.ts        ← POST/GET /actors
│       │   ├── products.ts      ← POST/GET /products
│       │   ├── tracking.ts      ← POST/GET /products/:id/checkpoints
│       │   ├── certificates.ts  ← POST/GET/DELETE certificates
│       │   └── health.ts        ← GET /health, /status
│       ├── schemas/
│       │   └── index.ts         ← Zod validation schemas
│       └── middleware/
│           └── auth.ts          ← Admin API key guard
├── prisma/
│   └── schema.prisma            ← PostgreSQL schema (off-chain mirror)
├── docker-compose.yml           ← Quorum + Postgres + API
├── Dockerfile
├── hardhat.config.ts
├── package.json
└── .env.example
```

---

## Quick Start

### Prerequisites
- Node.js 20+
- Docker + Docker Compose
- Git

### 1. Install & configure

```bash
git clone <your-repo>
cd nepal-supply-chain

npm install

cp .env.example .env
# Edit .env — at minimum set ADMIN_API_KEY and JWT_SECRET
```

### 2. Start infrastructure (Quorum + Postgres)

```bash
docker-compose up -d postgres quorum
# Wait ~30 seconds for Quorum to mine its genesis block
```

### 3. Compile & deploy the contract

```bash
npm run compile
npm run deploy
# Saves contract address to deployed.json — update CONTRACT_ADDRESS in .env
```

### 4. Run database migrations

```bash
npm run db:generate
npm run db:migrate
```

### 5. Start the API

```bash
npm run api:dev
# API: http://localhost:3000/api/v1
# Docs: http://localhost:3000/docs
```

### 6. Run the end-to-end demo

```bash
npm run interact
# Simulates: farmer → distributor → customs → auditor → retailer
```

### 7. Run contract tests

```bash
npm run test
```

---

## API Endpoints

All routes are prefixed with `/api/v1`.

### Actors
| Method | Route | Description | Auth |
|--------|-------|-------------|------|
| `POST` | `/actors` | Register an actor | — |
| `POST` | `/actors/verify` | Verify an actor | `x-admin-key` |
| `GET`  | `/actors/:actorId` | Get actor by ID | — |
| `GET`  | `/actors/wallet/:address` | Get actor by wallet | — |

### Products
| Method | Route | Description | Auth |
|--------|-------|-------------|------|
| `POST` | `/products` | Create a product | — |
| `GET`  | `/products/:productId` | Get product details | — |

### Tracking
| Method | Route | Description | Auth |
|--------|-------|-------------|------|
| `POST` | `/products/:productId/checkpoints` | Add checkpoint | — |
| `GET`  | `/products/:productId/history` | Get tracking timeline | — |

### Certificates
| Method | Route | Description | Auth |
|--------|-------|-------------|------|
| `POST` | `/products/:productId/certificates` | Issue certificate | `x-admin-key` |
| `GET`  | `/products/:productId/certificates` | List certificates | — |
| `DELETE` | `/certificates/:certId` | Revoke certificate | `x-admin-key` |
| `GET`  | `/certificates/:certId/valid` | Check validity | — |

### System
| Method | Route | Description |
|--------|-------|-------------|
| `GET`  | `/health` | Liveness probe |
| `GET`  | `/status` | Chain + DB readiness |

---

## Example API Usage

### Register and verify a farmer

```bash
# Register
curl -X POST http://localhost:3000/api/v1/actors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Ram Bahadur Thapa",
    "location": "Jumla, Karnali Province",
    "role": "FARMER"
  }'
# → { "actorId": "0x...", "txHash": "0x..." }

# Verify (admin)
curl -X POST http://localhost:3000/api/v1/actors/verify \
  -H "Content-Type: application/json" \
  -H "x-admin-key: your-secure-admin-api-key" \
  -d '{ "actorId": "0x..." }'
```

### Create a product

```bash
curl -X POST http://localhost:3000/api/v1/products \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jumla Apple",
    "category": "AGRICULTURE",
    "origin": "Jumla, Karnali Province",
    "quantity": 500,
    "unit": "kg",
    "signerRole": "FARMER"
  }'
# → { "productId": "0x...", "txHash": "0x..." }
```

### Track a product

```bash
# Distributor picks up
curl -X POST http://localhost:3000/api/v1/products/0x.../checkpoints \
  -H "Content-Type: application/json" \
  -d '{
    "status": "IN_TRANSIT",
    "location": "Surkhet Highway, Dailekh",
    "notes": "Refrigerated truck. Temp: 4°C",
    "signerRole": "DISTRIBUTOR"
  }'

# Get full history (for QR scan)
curl http://localhost:3000/api/v1/products/0x.../history
```

### Issue a certificate

```bash
curl -X POST http://localhost:3000/api/v1/products/0x.../certificates \
  -H "Content-Type: application/json" \
  -H "x-admin-key: your-secure-admin-api-key" \
  -d '{
    "certType": "FOOD_SAFETY",
    "expiresAt": "2025-12-31T00:00:00Z"
  }'
```

---

## Deployment (Production)

### Docker Compose (single server)
```bash
docker-compose up -d
```

### AWS (recommended for Nepal)
1. **EC2 Mumbai (ap-south-1)** — closest region, best latency for Nepal
2. **RDS PostgreSQL** — managed database
3. **Quorum node** — EC2 t3.medium minimum (can run multiple validator nodes)
4. **Nginx** — reverse proxy in front of the API

### Environment Notes for Nepal
- `location` fields fully support Nepali Unicode (देवनागरी)
- `gasPrice: 0` — Quorum private chain, no transaction fees
- QR code consumer endpoint: `GET /products/:productId/history` — this is what the QR scan opens

---

## Next Steps (Post-MVP)

| Priority | Feature |
|----------|---------|
| High | QR code generation endpoint |
| High | Frontend dashboard (React/Next.js) |
| High | Replace owner-only verification with multi-sig |
| Medium | IPFS upload endpoint for product images |
| Medium | Analytics dashboard (product volumes by district) |
| Medium | Mobile app for farmers (offline-first, QR scan) |
| Low | SMS notification on checkpoint events |
| Low | Export to PDF for customs documentation |
>>>>>>> 2a3e5f3 (Initial commit: Nepal supply chain dashboard, contracts, and API)
