import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, ChevronDown, Cigarette, Package } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { api, parseError } from '@/lib/api';
import { useAuth, useBrands, useInvalidateAll } from '@/hooks/useAuth';
import { OCCASIONS, OCCASION_LABELS, brandLabel, nowTimeKey, todayKey, toIso } from '@/lib/format';
import type { CreateSmokingResult, InventoryBrandRow, Occasion } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Shortage { message: string; available?: number; missing?: number }

/**
 * Quick log (create) and edit dialog for smoking entries.
 * Create mode: tap 1 / 2 / 3 (or a custom quantity) and it is saved immediately with the current date & time,
 * unless you changed them under "More details".
 */
export function SmokingEntryDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { tz, user } = useAuth();
  const invalidate = useInvalidateAll();
  const brands = useBrands();
  const stockQ = useQuery({ queryKey: ['inventory', 'by-brand'], queryFn: () => api.get<InventoryBrandRow[]>('/inventory/by-brand'), enabled: open });

  const [brandId, setBrandId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [touchedTime, setTouchedTime] = useState(false);
  const [occasion, setOccasion] = useState<Occasion | ''>('');
  const [mood, setMood] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [untracked, setUntracked] = useState(false);
  const [shortage, setShortage] = useState<Shortage | null>(null);

  const activeBrands = useMemo(
    () => (brands.data ?? []).filter((b) => b.isActive),
    [brands.data],
  );

  // (re)initialise whenever the dialog opens
  useEffect(() => {
    if (!open) return;
    setShortage(null);
    setUntracked(false);
    setQuantity('1');
    setDate(todayKey(tz));
    setTime(nowTimeKey(tz));
    setTouchedTime(false);
    setOccasion('');
    setMood('');
    setLocation('');
    setNotes('');
    setShowMore(false);
  }, [open, tz]);

  // default brand once brands are known
  useEffect(() => {
    if (!open || brandId || !activeBrands.length) return;
    const def = activeBrands.find((b) => b._id === user.settings.defaultBrandId) ?? activeBrands[0];
    setBrandId(def._id);
  }, [open, brandId, activeBrands, user.settings.defaultBrandId]);

  const qty = Number(quantity);
  const qtyValid = Number.isInteger(qty) && qty >= 1 && qty <= 200;
  const available = stockQ.data?.find((r) => r.brandId === brandId)?.available;
  const overStock = user.settings.stockWarnings && available !== undefined && qtyValid && qty > available;

  const save = useMutation({
    mutationFn: async ({ q, allowUntracked }: { q: number; allowUntracked: boolean }) => {
      const body = {
        brandId,
        quantity: q,
        // untouched quick-log => stamp the real "now" at the moment of saving
        smokingDateTime: touchedTime ? toIso(date, time, tz) : new Date().toISOString(),
        occasion: occasion || null,
        mood,
        location,
        notes,
        allowUntracked,
      };
      return api.post<CreateSmokingResult>('/smoking', body);
    },
    onSuccess: async (res, vars) => {
      setShortage(null);
      toast.success(`Logged ${vars.q} cigarette${vars.q > 1 ? 's' : ''}`);
      for (const a of res.alerts ?? []) (a.level === 'warning' ? toast.warning : toast.info)(a.message, { duration: 6000 });
      await invalidate();
      onOpenChange(false);
    },
    onError: (e) => {
      const err = parseError(e);
      if (err.code === 'INSUFFICIENT_STOCK') {
        setShortage({ message: err.message, available: err.details?.available, missing: err.details?.missing });
      } else toast.error(err.message);
    },
  });

  const submit = (q: number, allowUntracked = untracked) => {
    if (!brandId) return toast.error('Choose a brand first');
    if (!date || !time) return toast.error('Choose a date and time');
    save.mutate({ q, allowUntracked });
  };

  const noBrands = !brands.isLoading && activeBrands.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Cigarette className="h-5 w-5 text-primary" />Quick log</DialogTitle>
          <DialogDescription>'Tap a number to log it right now.'</DialogDescription>
        </DialogHeader>

        {noBrands ? (
          <div className="rounded-xl border border-dashed p-5 text-center text-sm">
            <Package className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
            <p className="font-medium">No brands yet</p>
            <p className="mb-3 text-muted-foreground">Record a purchase first - it creates the brand and your stock.</p>
            <Button asChild size="sm" onClick={() => onOpenChange(false)}><Link to="/purchases?new=1">Add a purchase</Link></Button>
          </div>
        ) : (
          <>
            <Field label="Brand" hint={available !== undefined ? <span className={cn(available === 0 && 'text-warning')}>{available} in stock</span> : undefined}>
              <Select value={brandId} onChange={(e) => { setBrandId(e.target.value); setShortage(null); }} aria-label="Brand">
                {activeBrands.map((b) => <option key={b._id} value={b._id}>{brandLabel(b)}</option>)}
              </Select>
            </Field>

            {(
              <div className="grid grid-cols-3 gap-3">
                {[1, 2, 3].map((n) => (
                  <Button key={n} size="xl" variant="secondary" className="h-20 flex-col gap-0 text-3xl hover:bg-primary hover:text-primary-foreground" loading={save.isPending && save.variables?.q === n}
                    disabled={save.isPending || !brandId} onClick={() => submit(n)} aria-label={`Smoked ${n} cigarette${n > 1 ? 's' : ''}`}>
                    {n}
                    <span className="text-[10px] font-normal opacity-70">{n === 1 ? 'cigarette' : 'cigarettes'}</span>
                  </Button>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2">
              <Field label="Custom quantity" className="flex-1" error={quantity && !qtyValid ? 'Enter a whole number from 1 to 200' : undefined}>
                <Input type="number" inputMode="numeric" min={1} max={200} value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={Boolean(quantity) && !qtyValid} />
              </Field>
              <Button className="h-10" disabled={!qtyValid || save.isPending || !brandId} onClick={() => submit(qty)}>Log {qtyValid ? qty : ''}</Button>
            </div>

            {(overStock || shortage) && (
              <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm" role="alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <div className="space-y-2">
                  <p>
                    {shortage?.message ?? `Only ${available} in stock for this brand - this entry would exceed it.`}
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 text-xs">
                    <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={untracked} onChange={(e) => setUntracked(e.target.checked)} />
                    Log the extra as <b>untracked</b> (no purchase recorded for it)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {shortage && (
                      <Button size="sm" variant="outline" onClick={() => { setUntracked(true); submit(qty, true); }} disabled={!qtyValid}>Log anyway as untracked</Button>
                    )}
                    <Button asChild size="sm" variant="ghost" onClick={() => onOpenChange(false)}><Link to="/purchases?new=1">Record a purchase</Link></Button>
                  </div>
                </div>
              </div>
            )}

            <button type="button" className="flex items-center gap-1 self-start text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore}>
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showMore && 'rotate-180')} /> More details (date, time, occasion…)
            </button>

            {showMore && (
              <div className="grid grid-cols-2 gap-3 animate-fade-in">
                <Field label="Date"><Input type="date" value={date} max={todayKey(tz)} onChange={(e) => { setDate(e.target.value); setTouchedTime(true); }} /></Field>
                <Field label="Time"><Input type="time" value={time} onChange={(e) => { setTime(e.target.value); setTouchedTime(true); }} /></Field>
                <Field label="Occasion" className="col-span-2">
                  <Select value={occasion} onChange={(e) => setOccasion(e.target.value as Occasion | '')}>
                    <option value="">—</option>
                    {OCCASIONS.map((o) => <option key={o} value={o}>{OCCASION_LABELS[o]}</option>)}
                  </Select>
                </Field>
                <Field label="Mood"><Input value={mood} maxLength={60} onChange={(e) => setMood(e.target.value)} placeholder="optional" /></Field>
                <Field label="Location"><Input value={location} maxLength={120} onChange={(e) => setLocation(e.target.value)} placeholder="optional" /></Field>
                <Field label="Notes" className="col-span-2"><Textarea value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="optional" /></Field>
              </div>
            )}

            {showMore && (
              <Button size="lg" loading={save.isPending} disabled={!qtyValid || !brandId} onClick={() => submit(qty)}>{`Log ${qtyValid ? qty : ''} with these details`}</Button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
