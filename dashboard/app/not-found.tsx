import Link from 'next/link';
import { buttonClass } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
      <h2 className="text-lg font-semibold text-slate-900">Not found</h2>
      <p className="mt-1 text-sm text-slate-500">
        That product or page doesn&rsquo;t exist.
      </p>
      <div className="mt-5">
        <Link href="/" className={buttonClass}>
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
