/** Server-side typed client for the Fastify supply-chain API.
 *  Imported only by Server Components — every call is uncached (live chain data). */

const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1';

// ── Response types ─────────────────────────────────────────────

export interface ProductListItem {
  productId: string;
  name: string;
  category: string;
  origin: string;
  quantity: number;
  unit: string;
  createdAt: string;
  createdByName: string | null;
  latestStatus: string | null;
  checkpointCount: number;
  certificateCount: number;
}

export interface Product {
  productId: string;
  name: string;
  category: string;
  origin: string;
  createdBy: string;
  quantity: number;
  unit: string;
  createdAt: string;
  metaHash: string;
}

export interface Checkpoint {
  checkpointId: string;
  productId: string;
  actorId: string;
  status: string;
  location: string;
  timestamp: string;
  notes: string;
}

export interface Certificate {
  certId: string;
  productId: string;
  issuedBy: string;
  certType: string;
  issuedAt: string;
  expiresAt: string | null;
  isValid: boolean;
  docHash: string;
}

export interface ActorListItem {
  actorId: string;
  wallet: string;
  name: string;
  location: string;
  role: string;
  isVerified: boolean;
  registeredAt: string;
  productCount: number;
}

// ── Fetch helpers ──────────────────────────────────────────────

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: 'no-store' });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`API responded ${res.status} for ${path}. ${body.slice(0, 160)}`);
  }
  return res.json() as Promise<T>;
}

// ── Endpoints ──────────────────────────────────────────────────

export async function listProducts(): Promise<ProductListItem[]> {
  const data = await getJson<{ products: ProductListItem[] }>('/products');
  return data.products;
}

export async function getProduct(id: string): Promise<Product | null> {
  const res = await fetch(`${API_URL}/products/${id}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API responded ${res.status} fetching product`);
  return res.json() as Promise<Product>;
}

export async function getHistory(id: string): Promise<Checkpoint[]> {
  const res = await fetch(`${API_URL}/products/${id}/history`, { cache: 'no-store' });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`API responded ${res.status} fetching history`);
  const data = (await res.json()) as { history: Checkpoint[] };
  return data.history;
}

export async function getCertificates(id: string): Promise<Certificate[]> {
  const data = await getJson<{ certificates: Certificate[] }>(`/products/${id}/certificates`);
  return data.certificates;
}

export async function listActors(): Promise<ActorListItem[]> {
  const data = await getJson<{ actors: ActorListItem[] }>('/actors');
  return data.actors;
}

/** Browser-facing API base (for QR <img> sources). */
export const PUBLIC_API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';
