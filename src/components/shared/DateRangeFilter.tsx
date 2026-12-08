import { useState } from 'react';
import { Input } from '@/components/ui/form';
import { Segmented } from '@/components/ui/misc';

export type RangeValue = { mode: '7' | '30' | '90' | 'custom'; from: string; to: string };
export const defaultRange = (mode: RangeValue['mode'] = '7'): RangeValue => ({ mode, from: '', to: '' });

/** Query params for the backend: {range} for presets, {from,to} for custom. */
export const rangeParams = (r: RangeValue) =>
  r.mode === 'custom' ? { from: r.from || undefined, to: r.to || undefined } : { range: Number(r.mode) };

export function DateRangeFilter({ value, onChange, presets = ['7', '30', '90'] }: { value: RangeValue; onChange: (v: RangeValue) => void; presets?: ('7' | '30' | '90')[] }) {
  const [custom, setCustom] = useState({ from: value.from, to: value.to });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        size="sm"
        value={value.mode}
        onChange={(mode) => onChange({ ...value, mode })}
        options={[...presets.map((p) => ({ value: p as RangeValue['mode'], label: `${p}d` })), { value: 'custom' as const, label: 'Custom' }]}
      />
      {value.mode === 'custom' && (
        <div className="flex items-center gap-1.5">
          <Input type="date" className="h-8 w-[9.5rem] text-xs" value={custom.from} max={custom.to || undefined}
            onChange={(e) => { setCustom({ ...custom, from: e.target.value }); onChange({ ...value, from: e.target.value, to: custom.to }); }} aria-label="From date" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" className="h-8 w-[9.5rem] text-xs" value={custom.to} min={custom.from || undefined}
            onChange={(e) => { setCustom({ ...custom, to: e.target.value }); onChange({ ...value, from: custom.from, to: e.target.value }); }} aria-label="To date" />
        </div>
      )}
    </div>
  );
}
