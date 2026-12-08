import type { ReactNode } from 'react';

/** Theme-aware chart colors (resolved from CSS variables so light/dark both work). */
export const COLORS = {
  primary: 'hsl(var(--primary))',
  accent: 'hsl(var(--accent))',
  warning: 'hsl(var(--warning))',
  muted: 'hsl(var(--muted-foreground))',
  destructive: 'hsl(var(--destructive))',
  grid: 'hsl(var(--chart-grid))',
};

export const axisProps = { tickLine: false, axisLine: false, tick: { fontSize: 12 } } as const;

export function ChartTooltip({
  active, payload, label, labelFormatter, valueFormatter,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string; color?: string; dataKey?: string; payload?: any }[];
  label?: string | number;
  labelFormatter?: (l: any, payload: any) => ReactNode;
  valueFormatter?: (v: any, name: string) => ReactNode;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border bg-card/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="mb-1 font-medium">{labelFormatter ? labelFormatter(label, payload[0]?.payload) : label}</p>
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-muted-foreground">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="tabular font-semibold text-foreground">{valueFormatter ? valueFormatter(p.value, p.name ?? '') : p.value}</span>
        </p>
      ))}
    </div>
  );
}
