import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, ShieldCheck, Target, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { Badge, Switch } from '@/components/ui/misc';
import { EmptyState, PageHeader, QueryState } from '@/components/shared/blocks';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { api, errorMessage } from '@/lib/api';
import { useAuth, useInvalidateAll } from '@/hooks/useAuth';
import { fmtDate, money, paiseToInput, toPaise } from '@/lib/format';
import type { Goal, GoalType } from '@/lib/types';
import { cn } from '@/lib/utils';

const META: Record<GoalType, { label: string; unit: string; help: string }> = {
  DAILY_LIMIT: { label: 'Daily limit', unit: 'cigarettes per day', help: 'Gentle heads-up when you reach it.' },
  WEEKLY_LIMIT: { label: 'Weekly limit', unit: 'cigarettes per week (Mon–Sun)', help: 'Counted from Monday.' },
  MONTHLY_SPEND_LIMIT: { label: 'Monthly spending limit', unit: 'estimated consumption cost per month', help: 'Based on the FIFO cost of what you smoked.' },
  REDUCTION_PERCENT: { label: 'Reduction target', unit: '% lower than your starting pace', help: 'Compared with the 14 days before the goal started.' },
};
const STATUS_STYLE = {
  ON_TRACK: { bar: 'bg-accent', badge: 'accent' as const, text: 'On track' },
  NEAR_LIMIT: { bar: 'bg-warning', badge: 'warning' as const, text: 'Getting close' },
  LIMIT_REACHED: { bar: 'bg-primary', badge: 'default' as const, text: 'Reached' },
  EXCEEDED: { bar: 'bg-warning', badge: 'warning' as const, text: 'Over' },
};

function GoalDialog({ open, onOpenChange, goal }: { open: boolean; onOpenChange: (o: boolean) => void; goal?: Goal }) {
  const { currency } = useAuth();
  const invalidate = useInvalidateAll();
  const [type, setType] = useState<GoalType>('DAILY_LIMIT');
  const [value, setValue] = useState('');
  const [err, setErr] = useState('');
  const editing = Boolean(goal);

  useEffect(() => {
    if (!open) return;
    setErr('');
    setType(goal?.goalType ?? 'DAILY_LIMIT');
    setValue(goal ? (goal.goalType === 'MONTHLY_SPEND_LIMIT' ? paiseToInput(goal.targetValue) : String(goal.targetValue)) : '');
  }, [open, goal]);

  const save = useMutation({
    mutationFn: (target: number) => (editing ? api.put(`/goals/${goal!._id}`, { targetValue: target }) : api.post('/goals', { goalType: type, targetValue: target })),
    onSuccess: async () => { toast.success(editing ? 'Goal updated' : 'Goal created'); await invalidate(); onOpenChange(false); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const submit = () => {
    let target: number | null;
    if (type === 'MONTHLY_SPEND_LIMIT') target = toPaise(value);
    else target = /^\d+$/.test(value) ? Number(value) : null;
    if (target === null || target <= 0) return setErr('Enter a positive number' + (type === 'MONTHLY_SPEND_LIMIT' ? ' (max 2 decimals)' : ' (whole number)'));
    if (type === 'REDUCTION_PERCENT' && target > 100) return setErr('Percentage must be between 1 and 100');
    setErr('');
    save.mutate(target);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{editing ? 'Edit goal' : 'New goal'}</DialogTitle><DialogDescription>{META[type].help}</DialogDescription></DialogHeader>
        <form className="space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label="Type">
            <Select value={type} disabled={editing} onChange={(e) => setType(e.target.value as GoalType)}>
              {(Object.keys(META) as GoalType[]).map((t) => <option key={t} value={t}>{META[t].label}</option>)}
            </Select>
          </Field>
          <Field label={type === 'MONTHLY_SPEND_LIMIT' ? `Target (${currency})` : type === 'REDUCTION_PERCENT' ? 'Target reduction (%)' : 'Target (cigarettes)'} hint={META[type].unit} error={err}>
            <Input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={Boolean(err)} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>{editing ? 'Save' : 'Create goal'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Goals() {
  const { tz, currency, readOnly } = useAuth();
  const invalidate = useInvalidateAll();
  const goals = useQuery({ queryKey: ['goals'], queryFn: () => api.get<Goal[]>('/goals') });
  const [dialog, setDialog] = useState<{ open: boolean; goal?: Goal }>({ open: false });
  const [toDelete, setToDelete] = useState<Goal | null>(null);

  const toggle = useMutation({
    mutationFn: (g: Goal) => api.put(`/goals/${g._id}`, { isActive: !g.isActive }),
    onSuccess: invalidate,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const del = useMutation({
    mutationFn: (id: string) => api.del(`/goals/${id}`),
    onSuccess: async () => { toast.success('Goal deleted'); setToDelete(null); await invalidate(); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const fmtVal = (g: Goal, v: number) => (g.goalType === 'MONTHLY_SPEND_LIMIT' ? money(v, currency) : g.goalType === 'REDUCTION_PERCENT' ? `${v}%` : String(v));

  return (
    <div className="space-y-6">
      <PageHeader title="Goals & progress" description="Optional limits to help you understand - and, if you choose, reduce - your consumption."
        actions={readOnly ? undefined : <Button onClick={() => setDialog({ open: true })}><Plus className="h-4 w-4" /> New goal</Button>} />

      <Card><CardContent className="flex gap-3 p-4 text-sm text-muted-foreground">
        <ShieldCheck className="h-5 w-5 shrink-0 text-accent" />
        <p>Goals only <b className="text-foreground">read</b> your records. Nothing is ever changed, hidden or adjusted to make a goal look met - the numbers below are exactly what you logged.</p>
      </CardContent></Card>

      <QueryState query={goals} isEmpty={(d) => d.length === 0}
        empty={<Card><EmptyState icon={<Target className="h-6 w-6" />} title="No goals yet" description="Set a daily or weekly limit, a monthly spending cap, or a gradual reduction target."
          action={readOnly ? undefined : <Button onClick={() => setDialog({ open: true })}><Plus className="h-4 w-4" /> Create a goal</Button>} /></Card>}>
        {(list) => {
          const daily = list.find((g) => g.goalType === 'DAILY_LIMIT' && g.isActive && g.progress);
          const weekly = list.find((g) => g.goalType === 'WEEKLY_LIMIT' && g.isActive && g.progress);
          return (<>
            {(daily || weekly) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {[{ g: daily, t: 'Today' }, { g: weekly, t: 'This week' }].map(({ g, t }) => g?.progress && (
                  <Card key={t}><CardContent className="p-5">
                    <p className="text-xs font-medium text-muted-foreground">{t}</p>
                    <p className="tabular mt-1 text-3xl font-semibold">{g.progress.current}<span className="text-base font-normal text-muted-foreground"> / {g.progress.target}</span></p>
                    <p className="mt-1 text-xs text-muted-foreground">{g.progress.message}</p>
                  </CardContent></Card>
                ))}
              </div>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((g) => {
                const p = g.progress;
                const st = p ? STATUS_STYLE[p.status] : null;
                const width = p ? Math.min(100, Math.max(0, p.percent)) : 0;
                return (
                  <Card key={g._id} className={cn(!g.isActive && 'opacity-60')}>
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{META[g.goalType].label}</p>
                          <p className="text-xs text-muted-foreground">Target {fmtVal(g, g.targetValue)} · since {fmtDate(g.startDate, tz)}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          {st && <Badge variant={st.badge}>{st.text}</Badge>}
                          <Switch disabled={readOnly} checked={g.isActive} onCheckedChange={() => toggle.mutate(g)} aria-label={g.isActive ? 'Pause goal' : 'Activate goal'} />
                        </div>
                      </div>
                      {p ? (<>
                        <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={width} aria-valuemin={0} aria-valuemax={100}>
                          <div className={cn('h-full rounded-full transition-all', st?.bar)} style={{ width: `${width}%` }} />
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground tabular">
                          <span>{p.unit === 'paise' ? money(p.current, currency) : p.unit === 'per day' ? `${p.current}/day` : p.current}</span>
                          <span>{p.percent}%</span>
                        </div>
                        <p className="text-sm">{p.message}</p>
                      </>) : <p className="text-sm text-muted-foreground">{g.isActive ? 'This goal has ended.' : 'Paused.'}</p>}
                      {!readOnly && <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setDialog({ open: true, goal: g })}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setToDelete(g)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                      </div>}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </>);
        }}
      </QueryState>

      <GoalDialog open={dialog.open} goal={dialog.goal} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} />
      <ConfirmDialog open={Boolean(toDelete)} onOpenChange={(o) => !o && setToDelete(null)} title="Delete this goal?" loading={del.isPending}
        description="Only the goal is removed - none of your records are touched." onConfirm={() => toDelete && del.mutate(toDelete._id)} />
    </div>
  );
}
