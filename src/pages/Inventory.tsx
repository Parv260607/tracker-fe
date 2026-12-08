import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Boxes, CircleDollarSign, Cigarette, Info, Package, PackagePlus, ShoppingCart, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Badge, Switch, Table, TBody, TD, TH, THead, TR } from '@/components/ui/misc';
import { EmptyState, PageHeader, QueryState, StatCard, StatSkeletonGrid } from '@/components/shared/blocks';
import { api, errorMessage } from '@/lib/api';
import { useAuth, useBrands, useInvalidateAll } from '@/hooks/useAuth';
import { brandLabel, fmtDate, money, nowTimeKey, num, toIso, toPaise, todayKey } from '@/lib/format';
import type { InventoryBatch, InventoryBrandRow, InventorySummary } from '@/lib/types';

function AdjustDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { tz, currency } = useAuth();
  const brands = useBrands();
  const invalidate = useInvalidateAll();
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [brandId, setBrandId] = useState('');
  const [brandName, setBrandName] = useState('');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [tried, setTried] = useState(false);
  const list = (brands.data ?? []).filter((b) => b.isActive);

  useEffect(() => {
    if (!open) return;
    setTried(false); setQuantity(''); setUnitCost(''); setNotes(''); setBrandName(''); setProductName('');
    setDate(todayKey(tz)); setTime(nowTimeKey(tz));
    setMode(list.length ? 'existing' : 'new');
    setBrandId(list[0]?._id ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tz]);

  const qOk = /^\d+$/.test(quantity) && Number(quantity) >= 1 && Number(quantity) <= 100000;
  const costPaise = unitCost === '' ? 0 : toPaise(unitCost);
  const brandOk = mode === 'existing' ? Boolean(brandId) : brandName.trim().length > 0;

  const save = useMutation({
    mutationFn: () => api.post('/inventory/adjustment', {
      ...(mode === 'existing' ? { brandId } : { brandName: brandName.trim(), productName: productName.trim() }),
      quantity: Number(quantity), unitCost: costPaise ?? 0, date: toIso(date, time, tz), notes,
    }),
    onSuccess: async () => { toast.success('Stock adjusted'); await invalidate(); onOpenChange(false); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust inventory</DialogTitle>
          <DialogDescription>Adds stock without counting it as an expense - for example opening stock, gifted or found cigarettes.</DialogDescription>
        </DialogHeader>
        <form className="grid grid-cols-2 gap-3" noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (qOk && brandOk && costPaise !== null) save.mutate(); }}>
          <div className="col-span-2 flex items-end gap-2">
            {mode === 'existing' ? (
              <Field label="Brand" className="flex-1" error={tried && !brandOk ? 'Choose a brand' : undefined}>
                <Select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                  <option value="">Choose brand…</option>
                  {list.map((b) => <option key={b._id} value={b._id}>{brandLabel(b)}</option>)}
                </Select>
              </Field>
            ) : (
              <div className="grid flex-1 grid-cols-2 gap-3">
                <Field label="Brand name" error={tried && !brandOk ? 'Enter a brand name' : undefined}><Input value={brandName} onChange={(e) => setBrandName(e.target.value)} /></Field>
                <Field label="Product"><Input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="optional" /></Field>
              </div>
            )}
            {list.length > 0 && <Button variant="ghost" size="sm" className="mb-1" onClick={() => setMode(mode === 'existing' ? 'new' : 'existing')}>{mode === 'existing' ? 'New brand' : 'Existing'}</Button>}
          </div>
          <Field label="Cigarettes to add" error={tried && !qOk ? 'Whole number, at least 1' : undefined}><Input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
          <Field label={`Cost per cigarette (${currency})`} hint="Optional - used only for valuing stock" error={costPaise === null ? 'Invalid amount' : undefined}>
            <Input inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Date"><Input type="date" value={date} max={todayKey(tz)} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Time"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          <Field label="Notes" className="col-span-2"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. found a pack / gift" /></Field>
          <DialogFooter className="col-span-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Add stock</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Inventory() {
  const { tz, currency, readOnly } = useAuth();
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [adjust, setAdjust] = useState(false);
  const summary = useQuery({ queryKey: ['inventory', 'summary'], queryFn: () => api.get<InventorySummary>('/inventory/summary') });
  const byBrand = useQuery({ queryKey: ['inventory', 'by-brand'], queryFn: () => api.get<InventoryBrandRow[]>('/inventory/by-brand') });
  const batches = useQuery({
    queryKey: ['inventory', 'batches', onlyAvailable],
    queryFn: () => api.get<InventoryBatch[]>('/inventory/batches', { onlyAvailable }),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Inventory" description="Available stock = purchased − consumed, tracked per brand and per purchase batch (FIFO)."
        actions={readOnly ? undefined : <Button variant="outline" onClick={() => setAdjust(true)}><PackagePlus className="h-4 w-4" /> Adjust inventory</Button>} />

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
            <p>Later, recording a purchase dated <i>before</i> those entries automatically absorbs them: they are re-matched to the new batch and costed properly. You can also use <b className="text-foreground">Adjust inventory</b> to add stock without an expense.</p>
          </div>
        </CardContent>
      </Card>

      <AdjustDialog open={adjust} onOpenChange={setAdjust} />
    </div>
  );
}
