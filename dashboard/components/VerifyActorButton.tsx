'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { verifyActorAction } from '@/app/actions';
import { Button } from '@/components/ui';

export function VerifyActorButton({ actorId }: { actorId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    setError(null);
    start(async () => {
      const res = await verifyActorAction(actorId);
      if (res.ok) {
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <div>
      <Button type="button" variant="secondary" onClick={onClick} disabled={pending}>
        {pending ? 'Verifying…' : 'Verify'}
      </Button>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
