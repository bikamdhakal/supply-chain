import { STATUS_META, ROLE_META, humanize } from '@/lib/constants';

/** Coloured pill for a tracking status. */
export function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? {
    label: humanize(status),
    badge: 'bg-slate-100 text-slate-700 ring-slate-600/20',
    dot: 'bg-slate-400',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

/** Coloured pill for an actor role. */
export function RoleBadge({ role }: { role: string }) {
  const meta = ROLE_META[role] ?? {
    label: humanize(role),
    badge: 'bg-slate-100 text-slate-700',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${meta.badge}`}
    >
      {meta.label}
    </span>
  );
}
