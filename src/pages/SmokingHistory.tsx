import { Fragment, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, History, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { Badge } from '@/components/ui/misc';
import { EmptyState, PageHeader, QueryState } from '@/components/shared/blocks';
import { Pagination } from '@/components/shared/Pagination';
import { useQuickLog } from '@/components/layout/QuickLogContext';
import { api } from '@/lib/api';
import { useAuth, useBrands } from '@/hooks/useAuth';
import { OCCASIONS, OCCASION_LABELS, brandLabel, dayjs, fmtDate, fmtTime, money } from '@/lib/format';
import type { Page, SmokingLog } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function SmokingHistory() {
  const { tz, currency, readOnly } = useAuth();
  const { openQuickLog } = useQuickLog();
  const brands = useBrands();
  const [filters, setFilters] = useState({ from: '', to: '', brandId: '', occasion: '' });
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => setPage(1), [filters, order]);

  const params = { page, limit: 30, ...filters, sortBy: 'smokingDateTime', order };
  const list = useQuery({ queryKey: ['smoking', params], queryFn: () => api.get<Page<SmokingLog>>('/smoking', params), placeholderData: (p) => p });

  const groups = useMemo(() => {
    const m = new Map<string, SmokingLog[]>();
    for (const l of list.data?.items ?? []) {
      const k = dayjs(l.smokingDateTime).tz(tz).format('YYYY-MM-DD');
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return [...m.entries()];
  }, [list.data, tz]);
  const filtered = Object.values(filters).some(Boolean);

  return (
    <div>
      <PageHeader title="Smoking history" description="Every entry, with the purchase batches it was costed from. Entries are permanent - they cannot be edited or deleted."
        actions={readOnly ? undefined : <Button onClick={openQuickLog}><Plus className="h-4 w-4" /> Log</Button>} />

      <Card className="mb-4 grid grid-cols-2 gap-2 p-3 sm:gap-3 sm:p-4 lg:grid-cols-5">
        <Input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} aria-label="From date" />
        <Input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} aria-label="To date" />
        <div className="col-span-2 lg:col-span-1">
          <Select value={filters.brandId} onChange={(e) => setFilters({ ...filters, brandId: e.target.value })} aria-label="Brand">
            <option value="">All brands</option>
            {(brands.data ?? []).map((b) => <option key={b._id} value={b._id}>{brandLabel(b)}</option>)}
          </Select>
        </div>
        <Select value={filters.occasion} onChange={(e) => setFilters({ ...filters, occasion: e.target.value })} aria-label="Occasion">
          <option value="">All occasions</option>
          {OCCASIONS.map((o) => <option key={o} value={o}>{OCCASION_LABELS[o]}</option>)}
        </Select>
        <Select value={order} onChange={(e) => setOrder(e.target.value as 'asc' | 'desc')} aria-label="Order">
          <option value="desc">Newest first</option><option value="asc">Oldest first</option>
        </Select>
      </Card>

      <Card className="overflow-hidden">
        <QueryState query={list} skeleton={<div className="h-64 animate-pulse bg-muted/40" />} isEmpty={(d) => d.items.length === 0}
          empty={<EmptyState icon={<History className="h-6 w-6" />} title={filtered ? 'No entries match these filters' : 'Nothing logged yet'}
            description={filtered ? 'Try widening the dates.' : 'Use Quick Log to record your first cigarette.'}
            action={!filtered && !readOnly && <Button onClick={openQuickLog}><Plus className="h-4 w-4" /> Quick log</Button>} />}>
          {(d) => (<>
            {groups.map(([day, rows]) => (
              <section key={day}>
                <header className="flex items-center justify-between bg-muted/50 px-4 py-2 text-xs font-medium">
                  <span>{fmtDate(dayjs.tz(day, tz).toDate(), tz, 'dddd, DD MMM YYYY')}</span>
                  <span className="tabular text-muted-foreground">{rows.reduce((s, r) => s + r.quantity, 0)} cigarettes · {money(rows.reduce((s, r) => s + r.totalCost, 0), currency)}</span>
                </header>
                <ul className="divide-y">
                  {rows.map((l) => (
                    <Fragment key={l._id}>
                      <li className="flex items-center gap-1 px-3 py-3 sm:gap-3 sm:px-4">
                        <button className="flex min-w-0 flex-1 items-center gap-2 text-left sm:gap-3" onClick={() => setOpen(open === l._id ? null : l._id)} aria-expanded={open === l._id} aria-label="Toggle batch details">
                          <span className="tabular w-11 shrink-0 text-xs text-muted-foreground sm:w-12 sm:text-sm">{fmtTime(l.smokingDateTime, tz)}</span>
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl sm:h-9 sm:w-9 bg-primary/15 text-sm font-semibold text-primary">{l.quantity}</span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-sm font-medium leading-tight">{l.brandNameSnapshot}</span>
                              {l.occasion && <Badge variant="muted">{OCCASION_LABELS[l.occasion]}</Badge>}
                              {l.untrackedQuantity > 0 && <Badge variant="warning">{l.untrackedQuantity} untracked</Badge>}
                            </span>
                            {l.notes && <span className="block truncate text-xs text-muted-foreground">{l.notes}</span>}
                          </span>
                          <span className="tabular shrink-0 text-sm">{money(l.totalCost, currency, { decimals: true })}</span>
                          <ChevronDown className={cn('hidden h-4 w-4 shrink-0 text-muted-foreground transition-transform sm:block', open === l._id && 'rotate-180')} />
                        </button>
                      </li>
                      {open === l._id && (
                        <li className="bg-muted/30 px-4 py-3 text-xs animate-fade-in">
                          <p className="mb-2 font-medium">Batch allocation (FIFO)</p>
                          {l.batchAllocations.map((a, i) => (
                            <p key={i} className="tabular flex justify-between gap-3 py-0.5 text-muted-foreground">
                              <span>{a.purchaseId ? `${a.quantity} × ${money(Math.round(a.unitCost), currency, { decimals: true })}` : `${a.quantity} untracked (no purchase batch)`}</span>
                              <span>{money(a.totalCost, currency, { decimals: true })}</span>
                            </p>
                          ))}
                          {(l.mood || l.location) && <p className="mt-2 text-muted-foreground">{[l.mood && `Mood: ${l.mood}`, l.location && `Location: ${l.location}`].filter(Boolean).join(' · ')}</p>}
                        </li>
                      )}
                    </Fragment>
                  ))}
                </ul>
              </section>
            ))}
            <Pagination page={d.page} totalPages={d.totalPages} total={d.total} onPage={setPage} />
          </>)}
        </QueryState>
      </Card>

    </div>
  );
}
