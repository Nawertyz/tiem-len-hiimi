/**
 * Navigation helpers for the single-page app (replace next/link and next/navigation).
 * The API mirrors what the pages already used: <Link href>, useRouter().push/replace/back/refresh,
 * useSearchParams().get, useParams, usePathname.
 */
import { forwardRef, type AnchorHTMLAttributes } from 'react';
import { Link as RouterLink, useLocation, useNavigate, useParams as useRouterParams, useSearchParams as useRouterSearch } from 'react-router-dom';

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { href: string; prefetch?: boolean; replace?: boolean };

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ href, prefetch: _prefetch, replace, ...rest }, ref) {
  void _prefetch;
  if (/^(https?:|mailto:|tel:)/.test(href)) return <a ref={ref} href={href} {...rest} />;
  return <RouterLink ref={ref} to={href} replace={replace} {...rest} />;
});

const refreshListeners = new Set<() => void>();
/** Pages that load data register here; router.refresh() reloads them (server-component refresh in Next). */
export function onRefresh(cb: () => void): () => void {
  refreshListeners.add(cb);
  return () => {
    refreshListeners.delete(cb);
  };
}

export function useRouter() {
  const navigate = useNavigate();
  return {
    push: (to: string) => navigate(to),
    replace: (to: string) => navigate(to, { replace: true }),
    back: () => navigate(-1),
    refresh: () => refreshListeners.forEach((cb) => cb()),
  };
}

export function useSearchParams(): URLSearchParams {
  return useRouterSearch()[0];
}

export function useParams<T = Record<string, string>>(): T {
  return useRouterParams() as unknown as T;
}

export function usePathname(): string {
  return useLocation().pathname;
}
