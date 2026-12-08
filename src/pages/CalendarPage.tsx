import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useQuickLog } from '@/components/layout/QuickLogContext';
import { EmptyState, PageHeader, QueryState, StatCard } from '@/components/shared/blocks';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/misc';
import { OCCASION_LABELS, dayjs, fmtDay, fmtMonth, fmtTime, money, num, todayKey } from '@/lib/format';
import type { CalendarData, Page, SmokingLog } from '@/lib/types';
import { cn } from '@/lib/utils';

const LEVEL_CLS = ['bg-muted/40', 'bg-primary/15', 'bg-primary/30', 'bg-primary/50', 'bg-primary/75 text-primary-foreground'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function DayDialog({ date, onClose }: { date: string | null; onClose: () => void }) {
  const { tz, currency, readOnly } = useAuth();
  const { openQuickLog } = useQuickLog();
  const q = useQuery({
    queryKey: ['smoking', 'day', date],
    queryFn: () => api.get<Page<SmokingLog>>('/smoking', { from: date!, to: date!, sortBy: 'smokingDateTime', order: 'asc', limit: 100 }),
    enabled: Boolean(date),
  });
  return (
    <Dialog open={Boolean(date)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{date ? fmtDay(date, 'dddd, DD MMM YYYY') : ''}</DialogTitle>
          <DialogDescription>Entries logged on this day</DialogDescription>
        </DialogHeader>
        <QueryState query={q} skeleton={<Skeleton className="h-32 w-full" />} isEmpty={(d) => d.items.length === 0}
          empty={<EmptyState title="Nothing logged" description="No smoking entries on this day." />}>
          {(d) => (
            <ul className="divide-y rounded-xl border">
              {d.items.map((e) => (
                <li key={e._id} className="flex items-start justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium"><span className="tabular">{fmtTime(e.smokingDateTime, tz)}</span> · {e.brandNameSnapshot}</p>
                    <p className="text-xs text-muted-foreground">{[e.occasion ? OCCASION_LABELS[e.occasion] : null, e.location, e.mood].filter(Boolean).join(' · ') || '—'}</p>
                    {e.notes && <p className="mt-0.5 text-xs italic text-muted-foreground">{e.notes}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular font-semibold">×{e.quantity}</p>
                    <p className="tabular text-xs text-muted-foreground">{money(e.totalCost, currency)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
        {!readOnly && <Button onClick={() => { onClose(); openQuickLog(); }}><Plus className="h-4 w-4" /> Add entry</Button>}
      </DialogContent>
    </Dialog>
  );
}

export default function CalendarPage() {
  const { tz, currency } = useAuth();
  const today = todayKey(tz);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['analytics', 'calendar', month], queryFn: () => api.get<CalendarData>('/analytics/calendar', { month }) });
  const shift = (n: number) => setMonth(dayjs(`${month}-01`).add(n, 'month').format('YYYY-MM'));

  return (
    <div>
      <PageHeader title="Calendar" description="Daily intensity of your smoking activity."
        actions={(
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
            <span className="min-w-32 text-center text-sm font-semibold">{fmtMonth(month, 'MMMM YYYY')}</span>
            <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" onClick={() => setMonth(today.slice(0, 7))}>Today</Button>
          </div>
        )} />
      <QueryState query={q} skeleton={<Skeleton className="h-96 w-full" />}>
        {(d) => (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <StatCard label="Smoked this month" value={num(d.totalCount)} tone="primary" sub={`peak day: ${num(d.max)}`} />
              <StatCard label="Consumption cost" value={money(d.totalCost, currency)} tone="accent" />
            </div>
            <Card>
              <CardContent className="p-3 sm:p-5">
                <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1 sm:gap-2" role="grid" aria-label={`Calendar for ${fmtMonth(month, 'MMMM YYYY')}`}>
                  {WEEKDAYS.map((w) => <div key={w} className="pb-1 text-center text-[11px] font-medium text-muted-foreground sm:text-xs">{w}</div>)}
                  {Array.from({ length: d.firstWeekday }, (_, i) => <div key={`pad${i}`} aria-hidden />)}
                  {d.days.map((day) => (
                    <button key={day.date} onClick={() => setSelected(day.date)} role="gridcell"
                      aria-label={`${fmtDay(day.date, 'DD MMMM')}: ${day.count} cigarettes, ${day.sessions} sessions`}
                      className={cn('flex aspect-square min-w-0 flex-col overflow-hidden items-center justify-between rounded-lg p-1 text-center transition-all hover:ring-2 hover:ring-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:aspect-[5/4] sm:rounded-xl sm:p-2',
                        LEVEL_CLS[day.level], day.date === today && 'ring-2 ring-accent')}>
                      <span className="self-start text-[10px] font-medium opacity-80 sm:text-xs">{Number(day.date.slice(8))}</span>
                      <span className="tabular text-sm font-semibold leading-none sm:text-lg">{day.count || ''}</span>
                      <span className="hidden w-full justify-between text-[10px] opacity-80 sm:flex">
                        <span>{day.count ? money(day.cost, currency, { compact: true }) : ''}</span>
                        <span>{day.sessions ? `${day.sessions}×` : ''}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
                  Less {LEVEL_CLS.map((c, i) => <span key={i} className={cn('h-3.5 w-3.5 rounded', c.split(' ')[0])} />)} More
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </QueryState>
      <DayDialog date={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
