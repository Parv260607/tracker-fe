import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Boxes, CircleDollarSign, Cigarette, Info, Package, ShoppingCart, TriangleAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Switch, Table, TBody, TD, TH, THead, TR } from '@/components/ui/misc';
import { EmptyState, PageHeader, QueryState, StatCard, StatSkeletonGrid } from '@/components/shared/blocks';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { brandLabel, fmtDate, money, num } from '@/lib/format';
import type { InventoryBatch, InventoryBrandRow, InventorySummary } from '@/lib/types';

export default function Inventory() {
  const { tz, currency } = useAuth();
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const summary = useQuery({ queryKey: ['inventory', 'summary'], queryFn: () => api.get<InventorySummary>('/inventory/summary') });
  const byBrand = useQuery({ queryKey: ['inventory', 'by-brand'], queryFn: () => api.get<InventoryBrandRow[]>('/inventory/by-brand') });
  const batches = useQuery({
    queryKey: ['inventory', 'batches', onlyAvailable],
    queryFn: () => api.get<InventoryBatch[]>('/inventory/batches', { onlyAvailable }),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Inventory" description="Available stock = purchased − consumed, tracked per brand and per purchase batch (FIFO)." />

      <QueryState query={summary} skeleton={<StatSkeletonGrid />}>
        {(s) => (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
            <StatCard label="Available now" value={num(s.available)} sub="cigarettes in stock" icon={<Package className="h-5 w-5" />} tone="accent" />
            <StatCard label="Total purchased" value={num(s.totalPurchased)} sub="cigarettes (incl. adjustments)" icon={<ShoppingCart className="h-5 w-5" />} tone="primary" />
            <StatCard label="Total smoked" value={num(s.totalSmoked)} sub={`${num(s.trackedConsumed)} from stock`} icon={<Cigarette className="h-5 w-5" />} />
            <StatCard label="Untracked consumption" value={num(s.untrackedConsumed)} sub="no purchase batch recorded" icon={<TriangleAlert className="h-5 w-5" />} tone={s.untrackedConsumed ? 'warning' : 'default'} />
            <StatCard label="Total purchase value" value={money(s.totalPurchaseValue, currency)} sub="what you actually paid" icon={<CircleDollarSign className="h-5 w-5" />} tone="primary" />
            <StatCard label="Remaining inventory value" value={money(s.remainingValue, currency)} sub="at each batch's real cost" icon={<Boxes className="h-5 w-5" />} tone="accent" />
          </div>
        )}
      </QueryState>

      <Card>
        <CardHeader><div><CardTitle>Stock by brand</CardTitle><CardDescription className="mt-1">Brands never share stock.</CardDescription></div></CardHeader>
        <CardContent className="p-0 pt-2">
          <QueryState query={byBrand} isEmpty={(d) => d.length === 0} empty={<EmptyState title="No brands yet" description="Record a purchase to create your first brand." />}>
            {(rows) => (
              <Table>
                <THead><TR><TH>Brand</TH><TH className="text-right">Purchased</TH><TH className="text-right">Smoked</TH><TH className="text-right">Available</TH><TH className="text-right">Purchase value</TH><TH className="text-right">Remaining value</TH></TR></THead>
                <TBody>
                  {rows.map((r) => (
                    <TR key={r.brandId}>
                      <TD><span className="font-medium">{brandLabel(r)}</span> {!r.isActive && <Badge variant="muted">Archived</Badge>}</TD>
                      <TD className="tabular text-right">{num(r.totalPurchased)}</TD>
                      <TD className="tabular text-right">{num(r.totalSmoked)}{r.untrackedConsumed > 0 && <span className="text-warning"> ({r.untrackedConsumed} untracked)</span>}</TD>
                      <TD className="tabular text-right font-semibold">{num(r.available)}</TD>
                      <TD className="tabular text-right">{money(r.purchaseValue, currency)}</TD>
                      <TD className="tabular text-right">{money(r.remainingValue, currency)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </QueryState>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div><CardTitle>Stock by purchase batch</CardTitle><CardDescription className="mt-1">Oldest batch is used first (FIFO).</CardDescription></div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch checked={onlyAvailable} onCheckedChange={setOnlyAvailable} aria-label="Only batches with stock remaining" /> Only batches with stock
          </label>
        </CardHeader>
        <CardContent className="p-0 pt-2">
          <QueryState query={batches} isEmpty={(d) => d.length === 0} empty={<EmptyState title={onlyAvailable ? 'No stock remaining' : 'No batches yet'} description="Add a purchase to create a batch." />}>
            {(rows) => (
              <Table>
                <THead><TR><TH>#</TH><TH>Purchased</TH><TH>Brand</TH><TH>Used</TH><TH className="text-right">Remaining</TH><TH className="text-right">Per cigarette</TH><TH className="text-right">Remaining value</TH></TR></THead>
                <TBody>
                  {rows.map((b, i) => {
                    const used = Math.round((b.consumed / b.totalCigarettes) * 100);
                    return (
                      <TR key={b.purchaseId}>
                        <TD className="text-muted-foreground">{i + 1}</TD>
                        <TD>{fmtDate(b.purchaseDate, tz)} {b.kind === 'ADJUSTMENT' && <Badge variant="warning">Adjustment</Badge>}</TD>
                        <TD>{brandLabel({ brandName: b.brandName, productName: b.productName })}</TD>
                        <TD>
                          <div className="w-32">
                            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-primary" style={{ width: `${used}%` }} /></div>
                            <p className="tabular mt-1 text-[11px] text-muted-foreground">{b.consumed} of {b.totalCigarettes} used</p>
                          </div>
                        </TD>
                        <TD className="tabular text-right font-semibold">{b.remaining}</TD>
                        <TD className="tabular text-right">{money(Math.round(b.costPerCigarette), currency, { decimals: true })}</TD>
                        <TD className="tabular text-right">{money(b.remainingValue, currency)}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </QueryState>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex gap-3 p-5 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="space-y-2">
            <p><b className="text-foreground">Untracked consumption.</b> If you smoke more than your recorded stock, Quick Log asks before saving the extra as <i>untracked</i> (or you can allow this in Settings). Untracked cigarettes carry no cost.</p>
            <p>Later, recording a purchase dated <i>before</i> those entries automatically absorbs them: they are re-matched to the new batch and costed properly.</p>
          </div>
        </CardContent>
      </Card>

    </div>
  );
}
