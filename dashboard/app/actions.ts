'use server';

/** Server Actions — the only place the dashboard mutates chain state.
 *  These run server-side, so the admin key never reaches the browser. */

const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1';
const ADMIN_KEY = process.env.API_ADMIN_KEY ?? '';

export type ActionResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/** Coax a readable message out of the API's several error shapes. */
function errMessage(json: unknown, status: number): string {
  const j = json as Record<string, unknown> | null;
  if (j && typeof j.error === 'string') return j.error;
  const nested = j?.error as { fieldErrors?: Record<string, string[]> } | undefined;
  if (nested?.fieldErrors) {
    const parts = Object.entries(nested.fieldErrors)
      .filter(([, v]) => v?.length)
      .map(([k, v]) => `${k}: ${v.join(', ')}`);
    if (parts.length) return parts.join(' · ');
  }
  if (j && typeof j.message === 'string') return j.message;
  return `Request failed (HTTP ${status})`;
}

async function send(
  method: 'POST' | 'DELETE',
  path: string,
  body: unknown,
  admin = false,
): Promise<ActionResult<Record<string, unknown>>> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(admin ? { 'x-admin-key': ADMIN_KEY } : {}),
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: errMessage(json, res.status) };
    return { ok: true, data: json as Record<string, unknown> };
  } catch {
    return { ok: false, error: 'Could not reach the API — is it running on :3000?' };
  }
}

// ── Products ───────────────────────────────────────────────────

export async function createProductAction(input: {
  name: string;
  category: string;
  origin: string;
  quantity: number;
  unit: string;
  signerRole: string;
}): Promise<ActionResult<{ productId: string; txHash: string }>> {
  return send('POST', '/products', input) as Promise<
    ActionResult<{ productId: string; txHash: string }>
  >;
}

// ── Checkpoints ────────────────────────────────────────────────

export async function addCheckpointAction(
  productId: string,
  input: { status: string; location: string; notes: string; signerRole: string },
): Promise<ActionResult<{ checkpointId: string; txHash: string }>> {
  return send('POST', `/products/${productId}/checkpoints`, input) as Promise<
    ActionResult<{ checkpointId: string; txHash: string }>
  >;
}

// ── Certificates ───────────────────────────────────────────────

export async function issueCertificateAction(
  productId: string,
  input: { certType: string; expiresAt: string | null },
): Promise<ActionResult<{ certId: string; txHash: string }>> {
  const body: Record<string, unknown> = { certType: input.certType };
  if (input.expiresAt) {
    const d = new Date(input.expiresAt);
    if (!Number.isNaN(d.getTime())) body.expiresAt = d.toISOString();
  }
  return send('POST', `/products/${productId}/certificates`, body, true) as Promise<
    ActionResult<{ certId: string; txHash: string }>
  >;
}

export async function revokeCertificateAction(
  certId: string,
): Promise<ActionResult<Record<string, unknown>>> {
  return send('DELETE', `/certificates/${certId}`, { signerRole: 'AUDITOR' }, true);
}

// ── Actors ─────────────────────────────────────────────────────

export async function registerActorAction(input: {
  name: string;
  location: string;
  role: string;
}): Promise<ActionResult<{ actorId: string; txHash: string }>> {
  return send('POST', '/actors', input) as Promise<
    ActionResult<{ actorId: string; txHash: string }>
  >;
}

export async function verifyActorAction(
  actorId: string,
): Promise<ActionResult<Record<string, unknown>>> {
  return send('POST', '/actors/verify', { actorId }, true);
}
