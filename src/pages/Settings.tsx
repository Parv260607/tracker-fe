import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Archive, Download, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { FamilySection } from '@/components/family/FamilySection';
import { Badge, Segmented, Switch } from '@/components/ui/misc';
import { EmptyState, PageHeader } from '@/components/shared/blocks';
import { api, downloadFile, errorMessage, parseError } from '@/lib/api';
import { useAuth, useBrands, useInvalidateAll } from '@/hooks/useAuth';
import { CURRENCIES, TIMEZONES, brandLabel, money, paiseToInput, toPaise } from '@/lib/format';
import type { Brand, Settings as SettingsT } from '@/lib/types';

const prefsSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80),
  currency: z.string().length(3),
  timezone: z.string().min(1),
  defaultBrandId: z.string(),
  defaultCigarettesPerBox: z.string().regex(/^\d+$/, 'Whole number').refine((v) => Number(v) >= 1 && Number(v) <= 1000, '1 – 1000'),
  dailyTarget: z.string().regex(/^\d*$/, 'Whole number').refine((v) => v === '' || Number(v) <= 500, 'Max 500'),
});
type Prefs = z.infer<typeof prefsSchema>;

function ToggleRow({ title, description, checked, onChange, disabled }: { title: string; description: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div><p className="text-sm font-medium">{title}</p><p className="text-xs text-muted-foreground">{description}</p></div>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} aria-label={title} />
    </div>
  );
}

function BrandDialog({ open, onOpenChange, brand }: { open: boolean; onOpenChange: (o: boolean) => void; brand?: Brand }) {
  const { currency, user } = useAuth();
  const invalidate = useInvalidateAll();
  const [v, setV] = useState({ brandName: '', productName: '', cigarettesPerBox: '20', defaultBoxPrice: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    setErr({});
    setV(brand
      ? { brandName: brand.brandName, productName: brand.productName, cigarettesPerBox: String(brand.cigarettesPerBox), defaultBoxPrice: brand.defaultBoxPrice ? paiseToInput(brand.defaultBoxPrice) : '' }
      : { brandName: '', productName: '', cigarettesPerBox: String(user.settings.defaultCigarettesPerBox), defaultBoxPrice: '' });
  }, [open, brand, user.settings.defaultCigarettesPerBox]);

  const save = useMutation({
    mutationFn: (body: object) => (brand ? api.put(`/brands/${brand._id}`, body) : api.post('/brands', body)),
    onSuccess: async () => { toast.success(brand ? 'Brand updated' : 'Brand added'); await invalidate(); onOpenChange(false); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const submit = () => {
    const e: Record<string, string> = {};
    if (!v.brandName.trim()) e.brandName = 'Enter a brand name';
    if (!/^\d+$/.test(v.cigarettesPerBox) || Number(v.cigarettesPerBox) < 1 || Number(v.cigarettesPerBox) > 1000) e.cigarettesPerBox = '1 – 1000';
    const price = v.defaultBoxPrice === '' ? 0 : toPaise(v.defaultBoxPrice);
    if (price === null) e.defaultBoxPrice = 'Invalid amount';
    setErr(e);
    if (Object.keys(e).length) return;
    save.mutate({ brandName: v.brandName.trim(), productName: v.productName.trim(), cigarettesPerBox: Number(v.cigarettesPerBox), defaultBoxPrice: price });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{brand ? 'Edit brand' : 'Add brand'}</DialogTitle><DialogDescription>Past records keep the name they were saved with.</DialogDescription></DialogHeader>
        <form className="grid grid-cols-2 gap-3" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label="Brand name" error={err.brandName}><Input value={v.brandName} onChange={(e) => setV({ ...v, brandName: e.target.value })} /></Field>
          <Field label="Product / variant"><Input value={v.productName} onChange={(e) => setV({ ...v, productName: e.target.value })} placeholder="optional" /></Field>
          <Field label="Cigarettes per box" error={err.cigarettesPerBox}><Input inputMode="numeric" value={v.cigarettesPerBox} onChange={(e) => setV({ ...v, cigarettesPerBox: e.target.value })} /></Field>
          <Field label={`Default box price (${currency})`} error={err.defaultBoxPrice}><Input inputMode="decimal" value={v.defaultBoxPrice} onChange={(e) => setV({ ...v, defaultBoxPrice: e.target.value })} placeholder="optional" /></Field>
          <DialogFooter className="col-span-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const DATASETS = [
  { key: 'purchases', label: 'Purchases' }, { key: 'smoking', label: 'Smoking logs' }, { key: 'inventory', label: 'Inventory' },
  { key: 'expenses', label: 'Expenses' }, { key: 'all', label: 'Complete history' },
];
const FORMATS = [{ key: 'csv', label: 'CSV' }, { key: 'xlsx', label: 'Excel' }, { key: 'json', label: 'JSON' }] as const;

export default function Settings() {
  const { user, currency, refreshUser, readOnly, viewing, setViewing } = useAuth();
  const brands = useBrands();
  const invalidate = useInvalidateAll();
  const [brandDialog, setBrandDialog] = useState<{ open: boolean; brand?: Brand }>({ open: false });
  const [busy, setBusy] = useState<string | null>(null);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<Prefs>({ resolver: zodResolver(prefsSchema) });
  useEffect(() => {
    reset({
      name: user.name, currency: user.currency, timezone: user.timezone, defaultBrandId: user.settings.defaultBrandId ?? '',
      defaultCigarettesPerBox: String(user.settings.defaultCigarettesPerBox), dailyTarget: user.settings.dailyTarget == null ? '' : String(user.settings.dailyTarget),
    });
  }, [user, reset]);

  const update = useMutation({
    mutationFn: (body: Partial<SettingsT> & { name?: string; currency?: string; timezone?: string }) => api.put('/settings', body),
    onSuccess: async () => { await refreshUser(); await invalidate(); toast.success('Settings saved'); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const archive = useMutation({
    mutationFn: (id: string) => api.del(`/brands/${id}`),
    onSuccess: async () => { toast.success('Brand deleted'); await invalidate(); },
    onError: async (e) => {
      const err = parseError(e);
      if (err.code === 'BRAND_IN_USE') { toast.info(err.message); await invalidate(); } else toast.error(err.message);
    },
  });
  const restore = useMutation({
    mutationFn: (id: string) => api.put(`/brands/${id}`, { isActive: true }),
    onSuccess: async () => { toast.success('Brand restored'); await invalidate(); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const onSave = (v: Prefs) =>
    update.mutate({
      name: v.name, currency: v.currency, timezone: v.timezone, defaultBrandId: v.defaultBrandId || null,
      defaultCigarettesPerBox: Number(v.defaultCigarettesPerBox), dailyTarget: v.dailyTarget === '' ? null : Number(v.dailyTarget),
    });

  const doExport = async (dataset: string, format: string) => {
    const id = `${dataset}:${format}`;
    setBusy(id);
    try { await downloadFile(`/export/${dataset}`, { format }); toast.success('Export downloaded'); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(null); }
  };

  if (readOnly) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" description="Family sharing." />
        <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <span>Preferences, brands and exports belong to your own account. You are viewing {viewing?.name}'s data.</span>
          <Button size="sm" onClick={() => setViewing(null)}>Back to my data</Button>
        </CardContent></Card>
        <FamilySection />
      </div>
    );
  }

  const s = user.settings;
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Preferences, family sharing, brands and data export." />

      <FamilySection />

      <Card>
        <CardHeader><div><CardTitle>Preferences</CardTitle><CardDescription className="mt-1">Defaults used by Quick Log, purchases and reports.</CardDescription></div></CardHeader>
        <CardContent>
          <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={handleSubmit(onSave)}>
            <Field label="Name" error={errors.name?.message}><Input {...register('name')} /></Field>
            <Field label="Currency" error={errors.currency?.message}>
              <Select {...register('currency')}>{[...new Set([user.currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}</Select>
            </Field>
            <Field label="Timezone" hint="Only changes how times are displayed and grouped. Events you already recorded never shift." error={errors.timezone?.message}>
              <Select {...register('timezone')}>{[...new Set([user.timezone, ...TIMEZONES])].map((t) => <option key={t}>{t}</option>)}</Select>
            </Field>
            <Field label="Default brand">
              <Select {...register('defaultBrandId')}>
                <option value="">None</option>
                {(brands.data ?? []).filter((b) => b.isActive).map((b) => <option key={b._id} value={b._id}>{brandLabel(b)}</option>)}
              </Select>
            </Field>
            <Field label="Default cigarettes per box" error={errors.defaultCigarettesPerBox?.message}><Input inputMode="numeric" {...register('defaultCigarettesPerBox')} /></Field>
            <Field label="Daily consumption target" hint="Leave empty for no target" error={errors.dailyTarget?.message}><Input inputMode="numeric" placeholder="none" {...register('dailyTarget')} /></Field>
            <div className="sm:col-span-2"><Button type="submit" loading={update.isPending} disabled={!isDirty}>Save preferences</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div><CardTitle>Notifications &amp; behaviour</CardTitle></div></CardHeader>
        <CardContent className="divide-y pt-0">
          <ToggleRow title="Goal notifications" description="Gentle, non-judgmental messages when a limit is near or reached." checked={s.goalNotifications} onChange={(v) => update.mutate({ goalNotifications: v })} disabled={update.isPending} />
          <ToggleRow title="Stock warnings" description="Warn when an entry would exceed your recorded stock, and when stock runs low." checked={s.stockWarnings} onChange={(v) => update.mutate({ stockWarnings: v })} disabled={update.isPending} />
          <ToggleRow title="Allow untracked consumption" description="Never block a log when stock is short; the extra is saved as untracked (no cost) and absorbed if you later add a matching purchase." checked={s.allowUntrackedConsumption} onChange={(v) => update.mutate({ allowUntrackedConsumption: v })} disabled={update.isPending} />
          <div className="flex items-center justify-between gap-4 py-3">
            <div><p className="text-sm font-medium">Theme</p><p className="text-xs text-muted-foreground">Dark is the default.</p></div>
            <Segmented size="sm" value={s.theme} onChange={(theme) => update.mutate({ theme })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div><CardTitle>Brands</CardTitle><CardDescription className="mt-1">Brands with history are archived rather than deleted.</CardDescription></div>
          <Button size="sm" onClick={() => setBrandDialog({ open: true })}><Plus className="h-4 w-4" /> Add brand</Button>
        </CardHeader>
        <CardContent className="p-0 pt-2">
          {brands.isLoading ? <div className="h-24 animate-pulse bg-muted/40" /> : !brands.data?.length ? (
            <EmptyState title="No brands yet" description="Add one here, or record a purchase and it is created for you." />
          ) : (
            <ul className="divide-y">
              {brands.data.map((b) => (
                <li key={b._id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{brandLabel(b)} {!b.isActive && <Badge variant="muted">Archived</Badge>}</p>
                    <p className="text-xs text-muted-foreground">{b.cigarettesPerBox} per box{b.defaultBoxPrice ? ` · ${money(b.defaultBoxPrice, currency)} default` : ''}</p>
                  </div>
                  <div className="flex shrink-0">
                    {!b.isActive && <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Restore brand" onClick={() => restore.mutate(b._id)}><RotateCcw className="h-4 w-4" /></Button>}
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Edit brand" onClick={() => setBrandDialog({ open: true, brand: b })}><Pencil className="h-4 w-4" /></Button>
                    {b.isActive && <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label="Archive or delete brand" onClick={() => archive.mutate(b._id)}>{<Trash2 className="h-4 w-4" />}</Button>}
                    {!b.isActive && <span className="grid h-8 w-8 place-items-center text-muted-foreground"><Archive className="h-4 w-4" /></span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div><CardTitle>Export data</CardTitle><CardDescription className="mt-1">Money is exported in {currency} (not paise). Dates use your timezone.</CardDescription></div></CardHeader>
        <CardContent className="space-y-3">
          {DATASETS.map((d) => (
            <div key={d.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
              <p className="text-sm font-medium">{d.label}</p>
              <div className="flex gap-2">
                {FORMATS.map((f) => (
                  <Button key={f.key} variant="outline" size="sm" loading={busy === `${d.key}:${f.key}`} disabled={busy !== null} onClick={() => doExport(d.key, f.key)}>
                    <Download className="h-3.5 w-3.5" /> {f.label}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <BrandDialog open={brandDialog.open} brand={brandDialog.brand} onOpenChange={(o) => setBrandDialog((d) => ({ ...d, open: o }))} />
    </div>
  );
}
