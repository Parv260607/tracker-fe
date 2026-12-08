import { useEffect, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Segmented } from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api';
import { useAuth, useBrands, useInvalidateAll } from '@/hooks/useAuth';
import { useDebounced } from '@/hooks/useDebounced';
import { brandLabel, money, nowTimeKey, paiseToInput, toIso, toPaise, todayKey } from '@/lib/format';
import type { PurchaseTotals, PurchaseType } from '@/lib/types';

const isInt = (s: string, max = 100000) => /^\d+$/.test(s) && Number(s) >= 1 && Number(s) <= max;

const schema = z
  .object({
    brandMode: z.enum(['existing', 'new']),
    brandId: z.string(),
    brandName: z.string().trim().max(80),
    productName: z.string().trim().max(80),
    purchaseType: z.enum(['INDIVIDUAL', 'BOX', 'MULTI_BOX']),
    totalCigarettes: z.string(),
    pricePerCigarette: z.string(),
    boxesPurchased: z.string(),
    cigarettesPerBox: z.string(),
    pricePerBox: z.string(),
    date: z.string().min(1, 'Choose a date'),
    time: z.string().min(1, 'Choose a time'),
    vendor: z.string().trim().max(120),
    notes: z.string().trim().max(500),
  })
  .superRefine((v, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (v.brandMode === 'existing' && !v.brandId) bad('brandId', 'Choose a brand');
    if (v.brandMode === 'new' && !v.brandName) bad('brandName', 'Enter a brand name');
    if (v.purchaseType === 'INDIVIDUAL') {
      if (!isInt(v.totalCigarettes)) bad('totalCigarettes', 'Whole number, at least 1');
      if (toPaise(v.pricePerCigarette) === null) bad('pricePerCigarette', 'Enter a valid price (max 2 decimals)');
    } else {
      if (v.purchaseType === 'MULTI_BOX' && !isInt(v.boxesPurchased, 1000)) bad('boxesPurchased', 'Whole number, at least 1');
      if (!isInt(v.cigarettesPerBox, 1000)) bad('cigarettesPerBox', 'Whole number, at least 1');
      if (toPaise(v.pricePerBox) === null) bad('pricePerBox', 'Enter a valid price (max 2 decimals)');
    }
  });
type Values = z.infer<typeof schema>;

/** Type-specific fields of the request, or null when inputs aren't valid yet. */
function typeFields(v: Values): Record<string, unknown> | null {
  if (v.purchaseType === 'INDIVIDUAL') {
    const p = toPaise(v.pricePerCigarette);
    return isInt(v.totalCigarettes) && p !== null ? { purchaseType: 'INDIVIDUAL', totalCigarettes: Number(v.totalCigarettes), pricePerCigarette: p } : null;
  }
  const p = toPaise(v.pricePerBox);
  if (p === null || !isInt(v.cigarettesPerBox, 1000)) return null;
  if (v.purchaseType === 'BOX') return { purchaseType: 'BOX', cigarettesPerBox: Number(v.cigarettesPerBox), pricePerBox: p };
  return isInt(v.boxesPurchased, 1000)
    ? { purchaseType: 'MULTI_BOX', boxesPurchased: Number(v.boxesPurchased), cigarettesPerBox: Number(v.cigarettesPerBox), pricePerBox: p }
    : null;
}

export function PurchaseFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { tz, user, currency } = useAuth();
  const brands = useBrands();
  const invalidate = useInvalidateAll();

  const defaults = useMemo<Values>(() => {
    return {
      brandMode: 'existing', brandId: user.settings.defaultBrandId ?? '', brandName: '', productName: '', purchaseType: 'BOX',
      totalCigarettes: '10', pricePerCigarette: '', boxesPurchased: '1', cigarettesPerBox: String(user.settings.defaultCigarettesPerBox),
      pricePerBox: '', date: todayKey(tz), time: nowTimeKey(tz), vendor: '', notes: '',
    };
  }, [tz, user.settings.defaultBrandId, user.settings.defaultCigarettesPerBox]);

  const { register, control, handleSubmit, reset, setValue, getValues, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults });

  useEffect(() => {
    if (!open) return;
    const d = { ...defaults };
    if (!d.brandId && brands.data?.length) d.brandMode = 'existing';
    reset(d);
  }, [open, defaults, reset, brands.data]);

  // no brands at all => start in "new brand" mode
  const brandList = useMemo(() => (brands.data ?? []).filter((b) => b.isActive), [brands.data]);
  useEffect(() => {
    if (open && brands.data && brandList.length === 0) setValue('brandMode', 'new');
  }, [open, brands.data, brandList.length, setValue]);

  const w = useWatch({ control }) as Values;
  const type = w.purchaseType ?? 'BOX';

  // pick brand defaults when the brand changes (new purchases only)
  useEffect(() => {
    if (!open || w.brandMode !== 'existing' || !w.brandId) return;
    const b = brandList.find((x) => x._id === w.brandId);
    if (!b) return;
    if (b.cigarettesPerBox) setValue('cigarettesPerBox', String(b.cigarettesPerBox));
    if (b.defaultBoxPrice && !getValues('pricePerBox')) setValue('pricePerBox', paiseToInput(b.defaultBoxPrice));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.brandId]);

  const fields = useMemo(() => (w.purchaseType ? typeFields(w as Values) : null), [w]);
  const debounced = useDebounced(JSON.stringify(fields), 300);
  const preview = useQuery({
    queryKey: ['purchases', 'preview', debounced],
    queryFn: () => api.post<PurchaseTotals>('/purchases/preview', JSON.parse(debounced)),
    enabled: open && debounced !== 'null',
    placeholderData: (p) => p,
  });

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body = {
        ...typeFields(v),
        ...(v.brandMode === 'existing' ? { brandId: v.brandId } : { brandName: v.brandName, productName: v.productName }),
        purchaseDate: toIso(v.date, v.time, tz),
        vendor: v.vendor,
        notes: v.notes,
      };
      return api.post('/purchases', body);
    },
    onSuccess: async () => {
      toast.success('Purchase recorded - stock updated');
      await invalidate();
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e), { duration: 8000 }),
  });

  const typeOptions: { value: PurchaseType; label: string }[] = [
    { value: 'INDIVIDUAL', label: 'Individual' }, { value: 'BOX', label: 'Box' }, { value: 'MULTI_BOX', label: 'Multiple boxes' },
  ];
  const p = preview.data;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add purchase</DialogTitle>
          <DialogDescription>'Totals are calculated for you; stock increases automatically.'</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid grid-cols-2 gap-3" noValidate>
          <div className="col-span-2 flex items-end gap-2">
            {w.brandMode === 'existing' ? (
              <Field label="Brand" className="flex-1" error={errors.brandId?.message}>
                <Select {...register('brandId')} aria-label="Brand">
                  <option value="">Choose brand…</option>
                  {brandList.map((b) => <option key={b._id} value={b._id}>{brandLabel(b)}</option>)}
                </Select>
              </Field>
            ) : (
              <div className="grid flex-1 grid-cols-2 gap-3">
                <Field label="Brand name" error={errors.brandName?.message}><Input {...register('brandName')} placeholder="e.g. Classic" /></Field>
                <Field label="Product / variant"><Input {...register('productName')} placeholder="optional" /></Field>
              </div>
            )}
            {brandList.length > 0 && (
              <Button variant="ghost" size="sm" className="mb-1" onClick={() => setValue('brandMode', w.brandMode === 'existing' ? 'new' : 'existing')}>
                {w.brandMode === 'existing' ? 'New brand' : 'Existing'}
              </Button>
            )}
          </div>

          <div className="col-span-2">
            <Controller control={control} name="purchaseType" render={({ field }) => <Segmented className="w-full [&>button]:flex-1" value={field.value} onChange={field.onChange} options={typeOptions} size="sm" />} />
          </div>

          {type === 'INDIVIDUAL' && (<>
            <Field label="Number of cigarettes" error={errors.totalCigarettes?.message}><Input inputMode="numeric" {...register('totalCigarettes')} /></Field>
            <Field label={`Price per cigarette (${currency})`} error={errors.pricePerCigarette?.message}><Input inputMode="decimal" {...register('pricePerCigarette')} placeholder="0.00" /></Field>
          </>)}
          {type !== 'INDIVIDUAL' && (<>
            {type === 'MULTI_BOX' && <Field label="Boxes purchased" error={errors.boxesPurchased?.message}><Input inputMode="numeric" {...register('boxesPurchased')} /></Field>}
            <Field label="Cigarettes per box" error={errors.cigarettesPerBox?.message}><Input inputMode="numeric" {...register('cigarettesPerBox')} /></Field>
            <Field label={`Price per box (${currency})`} error={errors.pricePerBox?.message}><Input inputMode="decimal" {...register('pricePerBox')} placeholder="0.00" /></Field>
          </>)}

          <div className="col-span-2 grid grid-cols-3 gap-2 rounded-xl border bg-muted/40 p-3 text-center" aria-live="polite">
            <div><p className="text-[11px] text-muted-foreground">Total cigarettes</p><p className="tabular text-lg font-semibold">{p ? p.totalCigarettes : '—'}</p></div>
            <div><p className="text-[11px] text-muted-foreground">Total amount</p><p className="tabular text-lg font-semibold">{p ? money(p.totalAmount, currency, { decimals: true }) : '—'}</p></div>
            <div><p className="text-[11px] text-muted-foreground">Per cigarette</p><p className="tabular text-lg font-semibold">{p ? money(Math.round(p.costPerCigarette), currency, { decimals: true }) : '—'}</p></div>
          </div>

          <Field label="Date" error={errors.date?.message}><Input type="date" max={todayKey(tz)} {...register('date')} /></Field>
          <Field label="Time" error={errors.time?.message}><Input type="time" {...register('time')} /></Field>
          <Field label="Shop / vendor" className="col-span-2"><Input {...register('vendor')} placeholder="optional" /></Field>
          <Field label="Notes" className="col-span-2"><Textarea {...register('notes')} placeholder="optional" /></Field>

          <DialogFooter className="col-span-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Add purchase</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
