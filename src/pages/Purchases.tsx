import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Search, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { Badge, Table, TBody, TD, TH, THead, TR } from '@/components/ui/misc';
import { EmptyState, PageHeader, QueryState } from '@/components/shared/blocks';
import { Pagination } from '@/components/shared/Pagination';
import { PurchaseFormDialog } from '@/components/purchases/PurchaseFormDialog';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useDebounced } from '@/hooks/useDebounced';
import { fmtDate, fmtTime, money } from '@/lib/format';
import type { Page, Purchase } from '@/lib/types';

const TYPE_LABEL = { INDIVIDUAL: 'Individual', BOX: 'Box', MULTI_BOX: 'Multiple boxes' } as const;

function Used({ p }: { p: Purchase }) {
  const used = p.totalCigarettes - p.remainingQuantity;
  const pctUsed = Math.round((used / p.totalCigarettes) * 100);
  return (
    <div className="min-w-[88px]">
      <p className="tabular text-xs">{used} / {p.totalCigarettes}<span className="md:hidden"> used</span></p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Used" aria-valuenow={pctUsed} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-accent" style={{ width: `${pctUsed}%` }} />
      </div>
    </div>
  );
}

export default function Purchases() {
  const { tz, currency, readOnly } = useAuth();
  const [sp, setSp] = useSearchParams();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [filters, setFilters] = useState({ from: '', to: '', purchaseType: '', kind: '' });
  const [sort, setSort] = useState<{ sortBy: 'purchaseDate' | 'totalAmount'; order: 'asc' | 'desc' }>({ sortBy: 'purchaseDate', order: 'desc' });
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({ open: false });

  useEffect(() => {
    if (sp.get('new') === '1') {
      setForm({ open: true });
      setSp({}, { replace: true });
    }
  }, [sp, setSp]);
  useEffect(() => setPage(1), [q, filters, sort]);

  const params = { page, limit: 15, q, ...filters, ...sort };
  const list = useQuery({ queryKey: ['purchases', params], queryFn: () => api.get<Page<Purchase>>('/purchases', params), placeholderData: (p) => p });

  const toggleSort = (by: 'purchaseDate' | 'totalAmount') =>
    setSort((s) => (s.sortBy === by ? { sortBy: by, order: s.order === 'desc' ? 'asc' : 'desc' } : { sortBy: by, order: 'desc' }));
  const SortIcon = ({ by }: { by: string }) => (sort.sortBy !== by ? null : sort.order === 'desc' ? <ArrowDown className="inline h-3 w-3" /> : <ArrowUp className="inline h-3 w-3" />);
  const filtered = Boolean(q || filters.from || filters.to || filters.purchaseType || filters.kind);

  return (
    <div>
      <PageHeader title="Purchases" description="Every pack you buy becomes a FIFO stock batch. Entries are permanent - they cannot be edited or deleted."
        actions={readOnly ? undefined : <Button onClick={() => setForm({ open: true })}><Plus className="h-4 w-4" /> Add purchase</Button>} />

      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by brand…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search by brand" />
        </div>
        <Select value={filters.purchaseType} onChange={(e) => setFilters({ ...filters, purchaseType: e.target.value })} aria-label="Purchase type">
          <option value="">All types</option><option value="INDIVIDUAL">Individual</option><option value="BOX">Box</option><option value="MULTI_BOX">Multiple boxes</option>
        </Select>
        <Select value={filters.kind} onChange={(e) => setFilters({ ...filters, kind: e.target.value })} aria-label="Kind">
          <option value="">Purchases &amp; adjustments</option><option value="PURCHASE">Purchases only</option><option value="ADJUSTMENT">Adjustments only</option>
        </Select>
        <div className="flex min-w-0 items-center gap-2 sm:col-span-2">
          <Input className="min-w-0" type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} aria-label="From date" />
          <Input className="min-w-0" type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} aria-label="To date" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <QueryState query={list} skeleton={<div className="h-64 animate-pulse bg-muted/40" />} isEmpty={(d) => d.items.length === 0}
          empty={<EmptyState icon={<ShoppingBag className="h-6 w-6" />} title={filtered ? 'No purchases match these filters' : 'No purchases yet'}
            description={filtered ? 'Try clearing the search or dates.' : 'Record your first purchase to start tracking stock.'}
            action={!filtered && !readOnly && <Button onClick={() => setForm({ open: true })}><Plus className="h-4 w-4" /> Add purchase</Button>} />}>
          {(d) => (<>
            <div className="hidden md:block">
              <Table>
                <THead><TR>
                  <TH><button onClick={() => toggleSort('purchaseDate')}>Date <SortIcon by="purchaseDate" /></button></TH>
                  <TH>Brand</TH><TH>Type</TH><TH className="text-right">Boxes</TH><TH className="text-right">Cigarettes</TH>
                  <TH className="text-right">Per box</TH><TH className="text-right">Per cigarette</TH><TH>Used</TH>
                  <TH className="text-right"><button onClick={() => toggleSort('totalAmount')}>Total <SortIcon by="totalAmount" /></button></TH>
                </TR></THead>
                <TBody>
                  {d.items.map((p) => (
                    <TR key={p._id}>
                      <TD><p>{fmtDate(p.purchaseDate, tz)}</p><p className="text-xs text-muted-foreground">{fmtTime(p.purchaseDate, tz)}</p></TD>
                      <TD><p className="font-medium">{p.brandNameSnapshot}</p>{p.productNameSnapshot && <p className="text-xs text-muted-foreground">{p.productNameSnapshot}</p>}</TD>
                      <TD>{p.kind === 'ADJUSTMENT' ? <Badge variant="warning">Adjustment</Badge> : <Badge variant="muted">{TYPE_LABEL[p.purchaseType]}</Badge>}</TD>
                      <TD className="tabular text-right">{p.boxesPurchased || '—'}</TD>
                      <TD className="tabular text-right">{p.totalCigarettes}</TD>
                      <TD className="tabular text-right">{p.pricePerBox ? money(p.pricePerBox, currency) : '—'}</TD>
                      <TD className="tabular text-right">{money(Math.round(p.costPerCigarette), currency, { decimals: true })}</TD>
                      <TD><Used p={p} /></TD>
                      <TD className="tabular text-right font-medium">{p.kind === 'ADJUSTMENT' && !p.totalAmount ? '—' : money(p.totalAmount, currency)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
            <ul className="divide-y md:hidden">
              {d.items.map((p) => (
                <li key={p._id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{p.brandNameSnapshot}{p.productNameSnapshot && <span className="text-muted-foreground"> · {p.productNameSnapshot}</span>}</p>
                      <p className="text-xs text-muted-foreground">{fmtDate(p.purchaseDate, tz)}, {fmtTime(p.purchaseDate, tz)}</p>
                    </div>
                    <div className="text-right">
                      <p className="tabular font-semibold">{p.kind === 'ADJUSTMENT' && !p.totalAmount ? '—' : money(p.totalAmount, currency)}</p>
                      {p.kind === 'ADJUSTMENT' ? <Badge variant="warning">Adjustment</Badge> : <Badge variant="muted">{TYPE_LABEL[p.purchaseType]}</Badge>}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {p.boxesPurchased ? `${p.boxesPurchased} box${p.boxesPurchased > 1 ? 'es' : ''} · ` : ''}{p.totalCigarettes} cigarettes · {money(Math.round(p.costPerCigarette), currency, { decimals: true })} each
                  </p>
                  <Used p={p} />
                </li>
              ))}
            </ul>
            <Pagination page={d.page} totalPages={d.totalPages} total={d.total} onPage={setPage} />
          </>)}
        </QueryState>
      </Card>

      <PurchaseFormDialog open={form.open} onOpenChange={(o) => setForm({ open: o })} />
    </div>
  );
}
