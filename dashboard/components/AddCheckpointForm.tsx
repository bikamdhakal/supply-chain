'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addCheckpointAction } from '@/app/actions';
import { TRACKING_STATUSES, ACTOR_ROLES, STATUS_META } from '@/lib/constants';
import { Field, Input, Select, Textarea, Button, Alert } from '@/components/ui';

export function AddCheckpointForm({ productId }: { productId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setOkMsg(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    const input = {
      status: String(fd.get('status') ?? 'IN_TRANSIT'),
      location: String(fd.get('location') ?? '').trim(),
      notes: String(fd.get('notes') ?? '').trim(),
      signerRole: String(fd.get('signerRole') ?? 'DISTRIBUTOR'),
    };

    start(async () => {
      const res = await addCheckpointAction(productId, input);
      if (res.ok) {
        setOkMsg('Checkpoint recorded on-chain.');
        form.reset();
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Status">
          <Select name="status" defaultValue="IN_TRANSIT" disabled={pending}>
            {TRACKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s]?.label ?? s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Signed by (role)">
          <Select name="signerRole" defaultValue="DISTRIBUTOR" disabled={pending}>
            {ACTOR_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Location">
        <Input
          name="location"
          required
          minLength={2}
          maxLength={200}
          placeholder="Naubise checkpoint, Dhading"
          disabled={pending}
        />
      </Field>

      <Field label="Notes" hint="Optional">
        <Textarea
          name="notes"
          rows={2}
          maxLength={500}
          placeholder="Temperature-controlled truck NA-3-1234"
          disabled={pending}
        />
      </Field>

      {error && <Alert kind="error">{error}</Alert>}
      {okMsg && <Alert kind="success">{okMsg}</Alert>}

      <Button type="submit" disabled={pending}>
        {pending ? 'Recording…' : 'Add checkpoint'}
      </Button>
    </form>
  );
}
