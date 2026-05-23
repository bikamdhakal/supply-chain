import { StatusBadge } from './StatusBadge';
import { formatDate, shortHash } from '@/lib/format';
import type { Checkpoint } from '@/lib/api';

/** Vertical provenance timeline — oldest checkpoint first. */
export function Timeline({
  checkpoints,
  actorNames,
}: {
  checkpoints: Checkpoint[];
  actorNames: Record<string, string>;
}) {
  if (!checkpoints.length) {
    return <p className="text-sm text-slate-500">No checkpoints recorded yet.</p>;
  }

  return (
    <ol className="space-y-6">
      {checkpoints.map((cp, i) => {
        const last = i === checkpoints.length - 1;
        return (
          <li key={cp.checkpointId} className="relative pl-8">
            {!last && (
              <span
                className="absolute left-[7px] top-5 -bottom-6 w-px bg-slate-200"
                aria-hidden
              />
            )}
            <span className="absolute left-0 top-1 flex h-4 w-4 items-center justify-center">
              <span className="h-3.5 w-3.5 rounded-full border-2 border-white bg-red-600 ring-1 ring-slate-300" />
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={cp.status} />
              <span className="text-xs text-slate-400">{formatDate(cp.timestamp)}</span>
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-800">{cp.location}</p>
            {cp.notes && <p className="mt-0.5 text-sm text-slate-600">{cp.notes}</p>}
            <p className="mt-1 text-xs text-slate-400">
              Logged by {actorNames[cp.actorId] ?? shortHash(cp.actorId)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
