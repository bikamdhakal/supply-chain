'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { registerActorAction } from '@/app/actions';
import { ACTOR_ROLES } from '@/lib/constants';
import { Field, Input, Select, Button, Alert } from '@/components/ui';

export function RegisterActorForm() {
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
      name: String(fd.get('name') ?? '').trim(),
      location: String(fd.get('location') ?? '').trim(),
      role: String(fd.get('role') ?? 'FARMER'),
    };

    start(async () => {
      const res = await registerActorAction(input);
      if (res.ok) {
        setOkMsg('Actor registered — awaiting verification.');
        form.reset();
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Name">
        <Input
          name="name"
          required
          minLength={2}
          maxLength={120}
          placeholder="Ram Bahadur Thapa"
          disabled={pending}
        />
      </Field>

      <Field label="Location" hint="District, Province">
        <Input
          name="location"
          required
          minLength={2}
          maxLength={200}
          placeholder="Jumla, Karnali Province"
          disabled={pending}
        />
      </Field>

      <Field label="Role">
        <Select name="role" defaultValue="FARMER" disabled={pending}>
          {ACTOR_ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
      </Field>

      {error && <Alert kind="error">{error}</Alert>}
      {okMsg && <Alert kind="success">{okMsg}</Alert>}

      <Button type="submit" disabled={pending}>
        {pending ? 'Registering…' : 'Register actor'}
      </Button>
    </form>
  );
}
