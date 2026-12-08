import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Banknote, CalendarDays, CalendarRange, Cigarette, Info, Package, Receipt, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { ChartCard, PageHeader, QueryState, StatCard, StatSkeletonGrid } from '@/components/shared/blocks';
import { COLORS, ChartTooltip, axisProps } from '@/components/shared/chart';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Skeleton } from '@/components/ui/misc';
import { fmtMonth, money, num } from '@/lib/format';
import type { ExpenseMonthly, ExpenseSummary, Projections } from '@/lib/types';

function Section({ title, description, badge, children }: { title: string; description: string; badge?: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {badge && <Badge variant="warning">{badge}</Badge>}
      </div>
      <p className="mb-3 text-sm text-muted-foreground">{description}</p>
      {children}
    </section>
  );
}

export default function Expenses() {
  const { currency } = useAuth();
  const m = (p: number, decimals = false) => money(p, currency, { decimals });
  const summary = useQuery({ queryKey: ['expenses', 'summary'], queryFn: () => api.get<ExpenseSummary>('/expenses/summary') });
  const monthly = useQuery({ queryKey: ['expenses', 'monthly', 12], queryFn: () => api.get<ExpenseMonthly>('/expenses/monthly', { months: 12 }) });
  const proj = useQuery({ queryKey: ['expenses', 'projections'], queryFn: () => api.get<Projections>('/expenses/projections') });

  return (
    <div>
      <PageHeader title="Expenses" description="What you actually paid, kept separate from the estimated cost of what you smoked." />

      <QueryState query={summary} skeleton={<StatSkeletonGrid n={6} />}>
        {(s) => (
          <>
            <Section title="Actual expenses" description="Money you actually paid when buying cigarettes.">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
                <StatCard label="Lifetime purchase spend" value={m(s.actual.lifetime)} icon={<Wallet className="h-5 w-5" />} tone="primary" sub={`${num(s.actual.purchaseCount)} purchases`} />
                <StatCard label="This month" value={m(s.actual.thisMonth)} icon={<CalendarDays className="h-5 w-5" />} />
                <StatCard label="This week" value={m(s.actual.thisWeek)} icon={<CalendarRange className="h-5 w-5" />} />
                <StatCard label="Average per day" value={m(s.actual.perDay)} icon={<Banknote className="h-5 w-5" />} sub={`over ${num(s.trackedDays)} days`} />
                <StatCard label="Average per month" value={m(s.actual.perMonth)} icon={<Receipt className="h-5 w-5" />} />
                <StatCard label="Avg cost per cigarette" value={m(s.averageCostPerCigarette, true)} icon={<Cigarette className="h-5 w-5" />} />
              </div>
            </Section>
            <Section title="Consumption cost" description="Estimated value of the cigarettes you smoked, using the real cost of the purchase batch each one came from (FIFO).">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
                <StatCard label="Lifetime consumption cost" value={m(s.consumption.lifetime)} icon={<Cigarette className="h-5 w-5" />} tone="accent" />
                <StatCard label="This month" value={m(s.consumption.thisMonth)} icon={<CalendarDays className="h-5 w-5" />} tone="accent" />
                <StatCard label="This week" value={m(s.consumption.thisWeek)} icon={<CalendarRange className="h-5 w-5" />} tone="accent" />
                <StatCard label="Cost per day" value={m(s.consumption.perDay)} icon={<Banknote className="h-5 w-5" />} tone="accent" />
                <StatCard label="Cost per month" value={m(s.consumption.perMonth)} icon={<Receipt className="h-5 w-5" />} tone="accent" />
                <StatCard label="Remaining inventory value" value={m(s.remainingInventoryValue)} icon={<Package className="h-5 w-5" />} tone="warning" sub={`${num(s.remainingStock)} cigarettes in stock`} />
              </div>
            </Section>
          </>
        )}
      </QueryState>

      <ChartCard title="Monthly: paid vs smoked" description="Purchases you paid for compared with the FIFO cost of what you smoked" className="mb-8">
        <QueryState query={monthly} skeleton={<Skeleton className="h-72 w-full" />}>
          {(d) => (
            <div className="h-72 w-full" role="img" aria-label="Monthly actual spend versus consumption cost chart">
              <ResponsiveContainer>
                <BarChart data={d.months} margin={{ left: -10, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="month" {...axisProps} tickFormatter={(v) => fmtMonth(v, 'MMM')} />
                  <YAxis {...axisProps} tickFormatter={(v) => money(v, currency, { compact: true })} />
                  <Tooltip cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} content={<ChartTooltip labelFormatter={(l) => fmtMonth(l)} valueFormatter={(v) => money(v, currency)} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="actualSpend" name="Actual spend" fill={COLORS.primary} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="consumptionCost" name="Consumption cost" fill={COLORS.accent} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </QueryState>
      </ChartCard>

      <Section title="Projections" badge="Estimates" description="What spending could look like if your current pattern continues. These are estimates, not actual expenses.">
        <QueryState query={proj} skeleton={<StatSkeletonGrid n={4} />}>
          {(p) => (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                {p.projections.map((x) => (
                  <Card key={x.key} className="border-dashed">
                    <CardHeader><div><CardTitle>{x.label}</CardTitle><CardDescription>≈ {num(x.cigarettes)} cigarettes</CardDescription></div><Badge variant="warning">Estimate</Badge></CardHeader>
                    <CardContent><p className="tabular text-2xl font-semibold">≈ {m(x.estimatedCost)}</p></CardContent>
                  </Card>
                ))}
              </div>
              <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{p.basis.note} Based on {num(p.basis.averageCigarettesPerDay, 1)} cigarettes/day at {m(p.basis.costPerCigarette, true)} each (window: {p.basis.windowDays} days).</span>
              </p>
            </>
          )}
        </QueryState>
      </Section>
    </div>
  );
}
