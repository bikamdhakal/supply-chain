import Link from 'next/link';
import { CreateProductForm } from '@/components/CreateProductForm';
import { Card, PageHeader } from '@/components/ui';

export default function NewProductPage() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Create a product"
        subtitle="Registers the product on-chain and logs its first HARVESTED checkpoint."
      />
      <Card className="p-6">
        <CreateProductForm />
      </Card>
      <p className="mt-4 text-sm">
        <Link href="/" className="text-slate-500 hover:text-slate-800">
          ← Back to dashboard
        </Link>
      </p>
    </div>
  );
}
