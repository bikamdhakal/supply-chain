'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { issueCertificateAction } from '@/app/actions';
import { CERT_TYPES, CERT_LABEL } from '@/lib/constants';
import { Field, Input, Select, Button, Alert } from '@/components/ui';

export function IssueCertForm({ productId }: { productId: string }) {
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
      certType: String(fd.get('certType') ?? 'ORGANIC'),
      expiresAt: String(fd.get('expiresAt') ?? '').trim() || null,
    };

    start(async () => {
      const res = await issueCertificateAction(productId, input);
      if (res.ok) {
        setOkMsg('Certificate issued on-chain.');
        form.reset();
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Certificate type">
        <Select name="certType" defaultValue="ORGANIC" disabled={pending}>
          {CERT_TYPES.map((c) => (
            <option key={c} value={c}>
              {CERT_LABEL[c]}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Expires on" hint="Leave blank for no expiry">
        <Input name="expiresAt" type="date" disabled={pending} />
      </Field>

      {error && <Alert kind="error">{error}</Alert>}
      {okMsg && <Alert kind="success">{okMsg}</Alert>}

      <Button type="submit" disabled={pending}>
        {pending ? 'Issuing…' : 'Issue certificate'}
      </Button>
    </form>
  );
}
