import Link from 'next/link';
import { listProducts, listActors } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, PageHeader, EmptyState, Alert, buttonClass } from '@/components/ui';
import { CATEGORY_LABEL } from '@/lib/constants';
import { formatDateShort } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let products;
  let actors;
  try {
    [products, actors] = await Promise.all([listProducts(), listActors()]);
  } catch (e) {
    return (
      <>
        <PageHeader title="Supply Chain Dashboard" />
        <Alert kind="error">
          Could not load data — make sure the Fastify API is running on{' '}
          <code className="font-mono">http://localhost:3000</code>. (
          {(e as Error).message})
        </Alert>
      </>
    );
  }

  const totalCheckpoints = products.reduce((s, p) => s + p.checkpointCount, 0);
  const totalCerts = products.reduce((s, p) => s + p.certificateCount, 0);
  const verified = actors.filter((a) => a.isVerified).length;

  return (
    <>
      <PageHeader
        title="Supply Chain Dashboard"
        subtitle="Live provenance across every registered product."
        action={
          <Link href="/products/new" className={buttonClass}>
            + New product
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Products" value={products.length} />
        <Stat label="Checkpoints" value={totalCheckpoints} />
        <Stat label="Certificates" value={totalCerts} />
        <Stat label="Actors" value={`${verified}/${actors.length} verified`} />
      </div>

      {products.length === 0 ? (
        <EmptyState title="No products yet">
          <Link href="/products/new" className="font-medium text-red-700 hover:underline">
            Create the first product
          </Link>{' '}
          to start tracking.
        </EmptyState>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Origin</th>
                  <th className="px-4 py-3 font-medium">Latest status</th>
                  <th className="px-4 py-3 text-center font-medium">Checkpoints</th>
                  <th className="px-4 py-3 text-center font-medium">Certs</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr
                    key={p.productId}
                    className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-400">
                        {CATEGORY_LABEL[p.category] ?? p.category} · {p.quantity}{' '}
                        {p.unit}
                        {p.createdByName ? ` · ${p.createdByName}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.origin}</td>
                    <td className="px-4 py-3">
                      {p.latestStatus ? (
                        <StatusBadge status={p.latestStatus} />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600">
                      {p.checkpointCount}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600">
                      {p.certificateCount}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateShort(p.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/track/${p.productId}`}
                        className="font-medium text-red-700 hover:underline"
                      >
                        Track →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-xl font-semibold text-slate-900">{value}</div>
    </Card>
  );
}
