'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { revokeCertificateAction } from '@/app/actions';
import { Button } from '@/components/ui';

export function RevokeCertButton({ certId }: { certId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    if (!window.confirm('Revoke this certificate? This cannot be undone.')) return;
    setError(null);
    start(async () => {
      const res = await revokeCertificateAction(certId);
      if (res.ok) {
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <div>
      <Button type="button" variant="danger" onClick={onClick} disabled={pending}>
        {pending ? 'Revoking…' : 'Revoke'}
      </Button>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
