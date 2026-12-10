import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  BarChart3, CalendarDays, Eye, Users, Cigarette, Flame, History, LayoutDashboard, LogOut, Menu, Moon, Package, Plus, Receipt, Settings, ShoppingBag, Sun, Target, Wallet, Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useQuickLog } from './QuickLogContext';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useMutation } from '@tanstack/react-query';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '#quick', label: 'Quick Log', icon: Zap },
  { to: '/history', label: 'Smoking History', icon: History },
  { to: '/purchases', label: 'Purchases', icon: ShoppingBag },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/expenses', label: 'Expenses', icon: Wallet },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/goals', label: 'Goals & Progress', icon: Target },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { openQuickLog } = useQuickLog();
  const { readOnly } = useAuth();
  return (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {NAV.filter((n) => !(readOnly && n.to === '#quick')).map((item) => {
        const Icon = item.icon;
        if (item.to === '#quick')
          return (
            <button key={item.label} onClick={() => { onNavigate?.(); openQuickLog(); }}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground">
              <Icon className="h-4.5 w-4.5 h-[18px] w-[18px]" /> {item.label}
            </button>
          );
        return (
          <NavLink key={item.to} to={item.to} end={'end' in item ? item.end : false} onClick={onNavigate}
            className={({ isActive }) =>
              cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                isActive ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground')}>
            <Icon className="h-[18px] w-[18px]" /> {item.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-3">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground"><Flame className="h-5 w-5" /></div>
      <div className="leading-tight">
        <p className="text-sm font-semibold">Smoke Tracker</p>
        <p className="text-[11px] text-muted-foreground">Personal habit &amp; spend log</p>
      </div>
    </div>
  );
}

export function AppLayout() {
  const { user, logout, refreshUser, family, viewing, readOnly, setViewing } = useAuth();
  const { openQuickLog } = useQuickLog();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  const dark = user.settings.theme !== 'light';
  const toggleTheme = useMutation({
    mutationFn: () => api.put('/settings', { theme: dark ? 'light' : 'dark' }),
    onSuccess: () => refreshUser(),
  });
  const title = NAV.find((n) => (n.to === '/' ? loc.pathname === '/' : n.to !== '#quick' && loc.pathname.startsWith(n.to)))?.label ?? '';

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-card/40 p-4 backdrop-blur lg:flex">
        <Brand />
        <div className="-mx-1 flex-1 overflow-y-auto px-1"><NavList /></div>
        <div className="rounded-xl bg-muted/60 p-3 text-xs">
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-muted-foreground">{user.email}</p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur md:px-8">
          <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></Button>
          <h2 className="min-w-0 truncate text-base font-semibold lg:hidden">{title}</h2>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            {family && family.members.length > 1 && (
              <label className="relative flex min-w-0 items-center">
                <Users className="pointer-events-none absolute left-2.5 h-4 w-4 text-muted-foreground" />
                <select aria-label="Whose data to view" value={viewing?.id ?? ''} onChange={(e) => setViewing(e.target.value || null)}
                  className="h-10 w-full min-w-0 max-w-[9.5rem] cursor-pointer appearance-none rounded-lg border border-input bg-background/60 pl-8 pr-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-[14rem] sm:pr-6">
                  <option value="">My data</option>
                  {family.members.filter((m) => m.id !== user.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
            )}
            {!readOnly && <Button size="lg" className="hidden h-10 shadow-lg shadow-primary/20 lg:inline-flex" onClick={openQuickLog}><Plus className="h-4 w-4" /> Quick Log</Button>}
            <Button variant="ghost" size="icon" className="shrink-0" onClick={() => toggleTheme.mutate()} aria-label="Toggle theme">{dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}</Button>
            <Button variant="ghost" size="icon" className="shrink-0" onClick={logout} aria-label="Sign out"><LogOut className="h-[18px] w-[18px]" /></Button>
          </div>
        </header>
        {viewing && (
          <div className="sticky top-16 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-warning/30 bg-warning/15 px-4 py-2 text-sm backdrop-blur md:px-8" role="status">
            <Eye className="h-4 w-4 shrink-0 text-warning" />
            <span className="min-w-0 flex-1">Viewing <b>{viewing.name}</b>'s data · read-only</span>
            <Button size="sm" variant="outline" onClick={() => setViewing(null)}>Back to my data</Button>
          </div>
        )}
        <main className="mx-auto w-full max-w-[1400px] p-4 pb-28 md:p-8 lg:pb-8"><Outlet key={viewing?.id ?? 'me'} /></main>
      </div>

      {/* mobile FAB */}
      {!readOnly && <button onClick={openQuickLog} aria-label="Quick log a cigarette"
        className="fixed bottom-5 right-5 z-40 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-2xl shadow-primary/30 transition-transform active:scale-95 lg:hidden"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
        <Cigarette className="h-7 w-7" />
      </button>}

      {/* mobile drawer */}
      <DialogPrimitive.Root open={menu} onOpenChange={setMenu}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-6 border-r bg-card p-4 shadow-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left lg:hidden">
            <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Main navigation menu</DialogPrimitive.Description>
            <Brand />
            <div className="flex-1 overflow-y-auto"><NavList onNavigate={() => setMenu(false)} /></div>
            <p className="px-3 text-xs text-muted-foreground"><Receipt className="mr-1 inline h-3 w-3" />{user.email}</p>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
