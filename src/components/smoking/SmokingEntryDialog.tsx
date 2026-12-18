import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, ChevronDown, Cigarette } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { api, parseError } from '@/lib/api';
import { useAuth, useBrands, useInvalidateAll } from '@/hooks/useAuth';
import { OCCASIONS, OCCASION_LABELS, brandLabel, nowTimeKey, todayKey, toIso, toPaise } from '@/lib/format';
import type { CreateSmokingResult, InventoryBrandRow, Occasion, Purchase } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Shortage { message: string; available?: number; missing?: number }

const NEW_BRAND = '__new__';

/**
 * Quick log: every save logs exactly ONE cigarette, stamped with the current date & time
 * (unless changed under "More details").
 * "Just bought" additionally records the purchase (brand, price - always that one cigarette) first, so the
 * cigarette is taken from the stock you just added.
 */
export function SmokingEntryDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { tz, user, currency, family } = useAuth();
  const invalidate = useInvalidateAll();
  const brands = useBrands();
  const stockQ = useQuery({ queryKey: ['inventory', 'by-brand'], queryFn: () => api.get<InventoryBrandRow[]>('/inventory/by-brand'), enabled: open });

  const [justBought, setJustBought] = useState(false);
  const [together, setTogether] = useState(false);
  const [partnerId, setPartnerId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [price, setPrice] = useState('');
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

  const activeBrands = useMemo(() => (brands.data ?? []).filter((b) => b.isActive), [brands.data]);
  const noBrands = !brands.isLoading && activeBrands.length === 0;
  const partners = useMemo(() => (family?.members ?? []).filter((m) => m.id !== user.id), [family, user.id]);
  const buying = justBought || noBrands; // with no brands the only way to log is to record a purchase first
  const creatingBrand = buying && (brandId === NEW_BRAND || noBrands);

  // (re)initialise whenever the dialog opens
  useEffect(() => {
    if (!open) return;
    setShortage(null);
    setUntracked(false);
    setJustBought(false);
    setTogether(false);
    setNewBrand('');
    setPrice('');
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

  // pick the partner (the only other family member is chosen automatically)
  useEffect(() => {
    if (!open) return;
    setPartnerId((cur) => (partners.some((p) => p.id === cur) ? cur : partners[0]?.id ?? ''));
  }, [open, partners]);
  const partner = partners.find((p) => p.id === partnerId);
  const withPartner = together && Boolean(partner);
  const need = withPartner ? 2 : 1; // together: one for you, one handed to your partner

  const available = stockQ.data?.find((r) => r.brandId === brandId)?.available;
  const overStock = !buying && user.settings.stockWarnings && available !== undefined && available < need;

  const save = useMutation({
    mutationFn: async (allowUntracked: boolean) => {
      const at = touchedTime ? new Date(toIso(date, time, tz)) : new Date();
      let logBrandId = brandId;
      let sourcePurchaseId: string | undefined;
      if (buying) {
        // 1) record the purchase of that one cigarette (priced at what was paid), a second earlier
        const purchase = await api.post<Purchase>('/purchases', {
          purchaseType: 'INDIVIDUAL',
          totalCigarettes: 1,
          pricePerCigarette: toPaise(price),
          ...(creatingBrand ? { brandName: newBrand.trim() } : { brandId }),
          purchaseDate: new Date(at.getTime() - 1000).toISOString(),
        });
        logBrandId = purchase.brandId;
        sourcePurchaseId = purchase._id;
      }
      // 2) log exactly one cigarette
      try {
        return await api.post<CreateSmokingResult>('/smoking', {
          brandId: logBrandId,
          quantity: 1,
          smokingDateTime: at.toISOString(),
          occasion: occasion || null,
          mood,
          location,
          notes,
          allowUntracked,
          justBought: buying,
          sourcePurchaseId,
          ...(withPartner ? { together: true, partnerId } : {}),
        });
      } catch (e) {
        if (buying) {
          await invalidate();
          toast.warning('Your purchase was saved, but the cigarette could not be logged.');
        }
        throw e;
      }
    },
    onSuccess: async (res) => {
      setShortage(null);
      toast.success(res.partnerName ? `Logged together with ${res.partnerName}` : buying ? 'Purchase saved and cigarette logged' : 'Logged 1 cigarette');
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

  const priceValid = price.trim() !== '' && toPaise(price) !== null;
  const buyValid = !buying || ((!creatingBrand || newBrand.trim().length > 0) && priceValid);

  const submit = (allowUntracked = untracked) => {
    if (!buying && !brandId) return toast.error('Choose a brand first');
    if (buying && !buyValid) return toast.error('Enter the brand and the price you paid');
    if (!date || !time) return toast.error('Choose a date and time');
    save.mutate(allowUntracked);
  };

  const canSubmit = buyValid && (buying || Boolean(brandId));
  const label = withPartner ? (buying ? 'Save purchase & log together' : `Log together with ${partner?.name.split(' ')[0]}`) : buying ? 'Save purchase & log it' : 'Log 1 cigarette';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent mobileFull aria-describedby={undefined} className="[&>:nth-child(2)]:mt-auto [&>:last-child]:mb-auto sm:[&>:nth-child(2)]:mt-0 sm:[&>:last-child]:mb-0">
        <DialogHeader className="flex-row items-center justify-between gap-3">
          <DialogTitle className="flex items-center gap-2"><Cigarette className="h-5 w-5 text-primary" />Quick log</DialogTitle>
          <div className="flex items-center gap-4">
            <label className={cn('flex items-center gap-1.5 text-sm font-medium', noBrands ? 'cursor-default' : 'cursor-pointer')}>
              <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={buying} disabled={noBrands}
                onChange={(e) => { setJustBought(e.target.checked); setShortage(null); }} />
              Just bought
            </label>
            {partners.length > 0 && (
              <label className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-violet-400">
                <input type="checkbox" className="h-4 w-4 accent-violet-500" checked={together}
                  onChange={(e) => { setTogether(e.target.checked); setShortage(null); }} />
                Together
              </label>
            )}
          </div>
        </DialogHeader>

        {withPartner && (
          <div className="space-y-2 rounded-xl border border-violet-500/40 bg-violet-500/10 p-3 text-sm animate-fade-in">
            {partners.length > 1 && (
              <Select value={partnerId} onChange={(e) => setPartnerId(e.target.value)} aria-label="Smoking with">
                {partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            )}
            <p className="text-xs text-muted-foreground">
              You smoke 1 and hand 1 to <b className="text-foreground">{partner?.name}</b>. Both cigarettes come out of <b className="text-foreground">your</b> stock
              {available !== undefined && !buying ? ` (${available} in stock)` : ''}; {partner?.name.split(' ')[0]} gets 1 added to theirs and a log for it.
            </p>
          </div>
        )}

        {buying ? (
          <div className="space-y-3 animate-fade-in">
            {!noBrands && (
              <Field label="Brand">
                <Select value={brandId} onChange={(e) => setBrandId(e.target.value)} aria-label="Brand">
                  {activeBrands.map((b) => <option key={b._id} value={b._id}>{brandLabel(b)}</option>)}
                  <option value={NEW_BRAND}>+ New brand…</option>
                </Select>
              </Field>
            )}
            {creatingBrand && (
              <Field label="Brand name"><Input value={newBrand} maxLength={80} onChange={(e) => setNewBrand(e.target.value)} placeholder="e.g. Classic" /></Field>
            )}
            <Field label={`Price paid (${currency})`} error={price && !priceValid ? 'Enter a valid price' : undefined}>
              <Input type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 18" />
            </Field>
          </div>
        ) : (
          <Field label="Brand" hint={available !== undefined ? <span className={cn(available === 0 && 'text-warning')}>{available} in stock</span> : undefined}>
            <Select value={brandId} onChange={(e) => { setBrandId(e.target.value); setShortage(null); }} aria-label="Brand">
              {activeBrands.map((b) => <option key={b._id} value={b._id}>{brandLabel(b)}</option>)}
            </Select>
          </Field>
        )}

        {!buying && (overStock || shortage) && (
          <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div className="space-y-2">
              <p>{shortage?.message ?? 'None in stock for this brand - this entry would exceed it.'}</p>
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={untracked} onChange={(e) => setUntracked(e.target.checked)} />
                Log it as <b>untracked</b> (no purchase recorded for it)
              </label>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setJustBought(true)}>I just bought some</Button>
                {shortage && <Button size="sm" variant="outline" onClick={() => { setUntracked(true); submit(true); }}>Log anyway as untracked</Button>}
              </div>
            </div>
          </div>
        )}

        <Button size="lg" className="h-14 text-base" loading={save.isPending} disabled={!canSubmit} onClick={() => submit()}>{label}</Button>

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
      </DialogContent>
    </Dialog>
  );
}
