import { clsx } from 'clsx';
import { Link } from '@/lib/navigation';

/** A link that looks like a button (avoids nesting a <button> inside an <a>). */
export function ButtonLink({ href, variant = 'solid', className, children }: { href: string; variant?: 'solid' | 'outline'; className?: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={clsx(
        'inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition',
        variant === 'solid' ? 'bg-hiimi-600 text-white hover:bg-hiimi-700' : 'border border-stone-400 bg-white text-stone-800 hover:bg-stone-50',
        className,
      )}
    >
      {children}
    </Link>
  );
}
