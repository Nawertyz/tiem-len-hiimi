/**
 * Session state for the app (replaces next-auth/react). The session itself is an HttpOnly cookie managed by
 * the Worker; this context only mirrors the current user. useSession() keeps NextAuth's shape
 * ({ data: { user } , status }) so existing pages did not have to change.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: 'USER' | 'ADMIN';
}

type Status = 'loading' | 'authenticated' | 'unauthenticated';
interface Ctx {
  user: SessionUser | null;
  status: Status;
  reload: () => Promise<void>;
}

const SessionContext = createContext<Ctx>({ user: null, status: 'loading', reload: async () => undefined });
let reloadSession: () => Promise<void> = async () => undefined;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const reload = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/session', { credentials: 'same-origin' });
      const j = (await r.json()) as { user: SessionUser | null };
      setUser(j.user);
      setStatus(j.user ? 'authenticated' : 'unauthenticated');
    } catch {
      setUser(null);
      setStatus('unauthenticated');
    }
  }, []);
  useEffect(() => {
    reloadSession = reload;
    void reload();
  }, [reload]);
  const value = useMemo(() => ({ user, status, reload }), [user, status, reload]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): { data: { user: SessionUser } | null; status: Status } {
  const { user, status } = useContext(SessionContext);
  return { data: user ? { user } : null, status };
}

/** signIn('credentials', { email, password, redirect: false }) → { ok, error } like NextAuth. */
export async function signIn(_provider: 'credentials', creds: { email: string; password: string; redirect?: boolean; callbackUrl?: string }): Promise<{ ok: boolean; error: string | null }> {
  const r = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: creds.email, password: creds.password }),
  });
  if (!r.ok) {
    const j = (await r.json().catch(() => null)) as { message?: string } | null;
    return { ok: false, error: j?.message ?? 'CredentialsSignin' };
  }
  await reloadSession();
  return { ok: true, error: null };
}

export async function signOut(opts: { callbackUrl?: string } = {}): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
  await reloadSession();
  window.location.assign(opts.callbackUrl ?? '/');
}
