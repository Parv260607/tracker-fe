import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { SmokingEntryDialog } from '@/components/smoking/SmokingEntryDialog';
import { useAuth } from '@/hooks/useAuth';

const Ctx = createContext<{ openQuickLog: () => void } | null>(null);

export function QuickLogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { readOnly } = useAuth();
  const openQuickLog = useCallback(() => { if (!readOnly) setOpen(true); }, [readOnly]);
  const value = useMemo(() => ({ openQuickLog }), [openQuickLog]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <SmokingEntryDialog open={open} onOpenChange={setOpen} />
    </Ctx.Provider>
  );
}

export function useQuickLog() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useQuickLog outside QuickLogProvider');
  return v;
}
