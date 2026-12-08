import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getToken, getViewAs, setToken, setViewAs as storeViewAs } from '@/lib/api';
import type { Brand, FamilyInfo, FamilyMember, User } from '@/lib/types';

interface AuthCtx {
  /** the signed-in user (settings, theme, writes always belong to them) */
  user: User;
  /** timezone / currency of whoever's data is on screen (you, or the family member being viewed) */
  tz: string;
  currency: string;
  family: FamilyInfo | null;
  /** the family member being viewed, or null when looking at your own data */
  viewing: FamilyMember | null;
  /** true while viewing someone else - the API refuses writes, and the UI hides them */
  readOnly: boolean;
  setViewing: (memberId: string | null) => void;
  logout: () => void;
  refreshUser: () => Promise<unknown>;
}
const Ctx = createContext<AuthCtx | null>(null);

export const ME_KEY = ['me'];
export const FAMILY_KEY = ['family'];

export function useMeQuery() {
  return useQuery({ queryKey: ME_KEY, queryFn: () => api.get<User>('/auth/me'), enabled: Boolean(getToken()), staleTime: 60_000 });
}
export function useFamilyQuery(enabled = true) {
  return useQuery({ queryKey: FAMILY_KEY, queryFn: () => api.get<FamilyInfo | null>('/family'), enabled: enabled && Boolean(getToken()), staleTime: 30_000 });
}

export function AuthProvider({ user, family, children }: { user: User; family: FamilyInfo | null; children: ReactNode }) {
  const qc = useQueryClient();
  const [viewId, setViewId] = useState<string | null>(() => getViewAs());

  // only valid while the person is still in your family
  const viewing = useMemo(() => (viewId && viewId !== user.id ? family?.members.find((m) => m.id === viewId) ?? null : null), [viewId, family, user.id]);

  useEffect(() => {
    if (viewId && !viewing) {
      storeViewAs(null);
      setViewId(null);
    }
  }, [viewId, viewing]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', user.settings.theme !== 'light');
    document.documentElement.classList.toggle('light', user.settings.theme === 'light');
  }, [user.settings.theme]);

  const setViewing = useCallback(
    (id: string | null) => {
      const next = id && id !== user.id ? id : null;
      storeViewAs(next);
      // cached data belongs to whoever was on screen - drop it all
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' && q.queryKey[0] !== 'family' });
      setViewId(next);
    },
    [qc, user.id],
  );

  const logout = useCallback(() => {
    setToken(null);
    storeViewAs(null);
    qc.clear();
    location.assign('/login');
  }, [qc]);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      tz: viewing?.timezone ?? user.timezone,
      currency: viewing?.currency ?? user.currency,
      family,
      viewing,
      readOnly: Boolean(viewing),
      setViewing,
      logout,
      refreshUser: () => qc.invalidateQueries({ queryKey: ME_KEY }),
    }),
    [user, family, viewing, setViewing, logout, qc],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

export function useBrands() {
  return useQuery({ queryKey: ['brands'], queryFn: () => api.get<Brand[]>('/brands'), staleTime: 30_000 });
}

/** After any write, refresh everything derived from the records (dashboard, analytics, inventory...). */
export function useInvalidateAll() {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' }), [qc]);
}
