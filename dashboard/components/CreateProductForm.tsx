'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createProductAction } from '@/app/actions';
import { CATEGORIES, CATEGORY_LABEL, PRODUCER_ROLES } from '@/lib/constants';
import { Field, Input, Select, Button, Alert } from '@/components/ui';

export function CreateProductForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const input = {
      name: String(fd.get('name') ?? '').trim(),
      category: String(fd.get('category') ?? 'AGRICULTURE'),
      origin: String(fd.get('origin') ?? '').trim(),
      quantity: Number(fd.get('quantity') ?? 0),
      unit: String(fd.get('unit') ?? '').trim(),
      signerRole: String(fd.get('signerRole') ?? 'FARMER'),
    };

    start(async () => {
      const res = await createProductAction(input);
      if (res.ok) {
        router.push(`/track/${res.data.productId}`);
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Product name">
        <Input
          name="name"
          required
          minLength={2}
          maxLength={120}
          placeholder="Jumla Apple"
          disabled={pending}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Category">
          <Select name="category" defaultValue="AGRICULTURE" disabled={pending}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Created by" hint="Only farmers & processors can create">
          <Select name="signerRole" defaultValue="FARMER" disabled={pending}>
            {PRODUCER_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Origin" hint="District, Province">
        <Input
          name="origin"
          required
          minLength={2}
          maxLength={200}
          placeholder="Jumla, Karnali Province"
          disabled={pending}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Quantity">
          <Input
            name="quantity"
            type="number"
            min={1}
            required
            defaultValue={1}
            disabled={pending}
          />
        </Field>
        <Field label="Unit">
          <Input
            name="unit"
            required
            maxLength={20}
            placeholder="kg"
            disabled={pending}
          />
        </Field>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <Button type="submit" disabled={pending}>
        {pending ? 'Creating on-chain…' : 'Create product'}
      </Button>
    </form>
  );
}
