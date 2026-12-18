import type { ReactNode } from 'react';
import { useSession } from '@/lib/session';
import { Loading, NeedLogin, Problem } from '@/components/PageState';
import { usePathname } from '@/lib/navigation';

/** UI guard only; every admin API call is authorised again on the server. */
export function AdminGuard({ children }: { children: ReactNode }) {
  const { data, status } = useSession();
  const path = usePathname();
  if (status === 'loading') return <Loading />;
  if (status === 'unauthenticated') return <NeedLogin next={path} />;
  if (data?.user.role !== 'ADMIN') return <Problem message="Không có quyền." />;
  return <>{children}</>;
}
