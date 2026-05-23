import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getProduct,
  getHistory,
  getCertificates,
  listActors,
  PUBLIC_API_URL,
} from '@/lib/api';
import { Timeline } from '@/components/Timeline';
import { StatusBadge } from '@/components/StatusBadge';
import { Card } from '@/components/ui';
import { AddCheckpointForm } from '@/components/AddCheckpointForm';
import { IssueCertForm } from '@/components/IssueCertForm';
import { RevokeCertButton } from '@/components/RevokeCertButton';
import { CATEGORY_LABEL, CERT_LABEL, humanize } from '@/lib/constants';
import { formatDate, formatDateShort, shortHash } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function TrackPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  if (!/^0x[0-9a-fA-F]{64}$/.test(productId)) notFound();

  const product = await getProduct(productId);
  if (!product) notFound();

  const [history, certificates, actors] = await Promise.all([
    getHistory(productId),
    getCertificates(productId),
    listActors(),
  ]);

  const actorNames: Record<string, string> = Object.fromEntries(
    actors.map((a) => [a.actorId, a.name] as const),
  );
  const latest = history.length ? history[history.length - 1].status : null;
  const qrSrc = `${PUBLIC_API_URL}/products/${productId}/qr?size=480`;

  return (
    <div className="space-y-6">
      <div className="text-sm">
        <Link href="/" className="text-slate-500 hover:text-slate-800">
          ← Dashboard
        </Link>
      </div>

      {/* ── Header: product details + QR ──────────────────────── */}
      <Card className="p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {product.name}
              </h1>
              {latest && <StatusBadge status={latest} />}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
              <Info
                label="Category"
                value={CATEGORY_LABEL[product.category] ?? product.category}
              />
              <Info label="Quantity" value={`${product.quantity} ${product.unit}`} />
              <Info label="Origin" value={product.origin} />
              <Info label="Created" value={formatDate(product.createdAt)} />
              <Info
                label="Created by"
                value={actorNames[product.createdBy] ?? shortHash(product.createdBy)}
              />
              <Info label="Product ID" value={shortHash(productId, 10, 8)} mono />
            </dl>
          </div>

          <div className="shrink-0 text-center">
            <div className="inline-block rounded-xl border border-slate-200 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrSrc}
                alt={`QR code linking to the tracking page for ${product.name}`}
                width={176}
                height={176}
                className="h-44 w-44"
              />
            </div>
            <p className="mt-2 text-xs text-slate-400">Scan to open this page</p>
            <a
              href={qrSrc}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-red-700 hover:underline"
            >
              Open full image ↗
            </a>
          </div>
        </div>
      </Card>

      {/* ── Timeline + certificates ───────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="mb-5 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Provenance timeline
          </h2>
          <Timeline checkpoints={history} actorNames={actorNames} />
        </Card>

        <Card className="h-fit p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Certificates ({certificates.length})
          </h2>
          {certificates.length === 0 ? (
            <p className="text-sm text-slate-500">No certificates issued.</p>
          ) : (
            <ul className="space-y-3">
              {certificates.map((c) => (
                <li
                  key={c.certId}
                  className="rounded-lg border border-slate-200 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800">
                      {CERT_LABEL[c.certType] ?? humanize(c.certType)}
                    </span>
                    {c.isValid ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        Valid
                      </span>
                    ) : (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">
                        Revoked
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Issued {formatDateShort(c.issuedAt)}
                    {c.expiresAt
                      ? ` · expires ${formatDateShort(c.expiresAt)}`
                      : ' · no expiry'}
                  </p>
                  {c.isValid && (
                    <div className="mt-2">
                      <RevokeCertButton certId={c.certId} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ── Operator actions ──────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-sm font-semibold text-slate-900">Add checkpoint</h2>
          <p className="mb-4 text-xs text-slate-500">
            Record a new tracking event on-chain.
          </p>
          <AddCheckpointForm productId={productId} />
        </Card>
        <Card className="p-6">
          <h2 className="text-sm font-semibold text-slate-900">Issue certificate</h2>
          <p className="mb-4 text-xs text-slate-500">
            Signed by the auditor wallet — requires the admin key.
          </p>
          <IssueCertForm productId={productId} />
        </Card>
      </div>
    </div>
  );
}

function Info({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className={`mt-0.5 text-slate-800 ${mono ? 'font-mono text-xs' : ''}`}>
        {value}
      </dd>
    </div>
  );
}
