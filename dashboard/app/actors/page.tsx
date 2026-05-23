import { listActors } from '@/lib/api';
import { RoleBadge } from '@/components/StatusBadge';
import { Card, PageHeader, Alert } from '@/components/ui';
import { RegisterActorForm } from '@/components/RegisterActorForm';
import { VerifyActorButton } from '@/components/VerifyActorButton';
import { shortHash } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function ActorsPage() {
  let actors;
  try {
    actors = await listActors();
  } catch (e) {
    return (
      <>
        <PageHeader title="Actors" subtitle="Supply chain participants." />
        <Alert kind="error">
          Could not load actors — is the API running? ({(e as Error).message})
        </Alert>
      </>
    );
  }

  const verified = actors.filter((a) => a.isVerified).length;

  return (
    <>
      <PageHeader
        title="Actors"
        subtitle={`${actors.length} registered · ${verified} verified · ${
          actors.length - verified
        } pending`}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {actors.length === 0 ? (
            <Card className="px-6 py-12 text-center text-sm text-slate-500">
              No actors registered yet.
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium">Location</th>
                      <th className="px-4 py-3 text-center font-medium">Products</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {actors.map((a) => (
                      <tr
                        key={a.actorId}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{a.name}</div>
                          <div className="font-mono text-xs text-slate-400">
                            {shortHash(a.wallet, 6, 4)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <RoleBadge role={a.role} />
                        </td>
                        <td className="px-4 py-3 text-slate-600">{a.location}</td>
                        <td className="px-4 py-3 text-center text-slate-600">
                          {a.productCount}
                        </td>
                        <td className="px-4 py-3">
                          {a.isVerified ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Verified
                            </span>
                          ) : (
                            <VerifyActorButton actorId={a.actorId} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>

        <Card className="h-fit p-6">
          <h2 className="text-sm font-semibold text-slate-900">Register actor</h2>
          <p className="mb-4 text-xs text-slate-500">
            New actors start unverified — verify them before they can transact.
          </p>
          <RegisterActorForm />
        </Card>
      </div>
    </>
  );
}
