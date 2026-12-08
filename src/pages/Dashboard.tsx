import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, Banknote, CalendarDays, CalendarRange, Cigarette, Flame, Package, Plus, TrendingDown, TrendingUp, Trophy, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useQuickLog } from '@/components/layout/QuickLogContext';
import { ChartCard, EmptyState, PageHeader, QueryState, StatCard, StatSkeletonGrid } from '@/components/shared/blocks';
import { COLORS, ChartTooltip, axisProps } from '@/components/shared/chart';
import { DateRangeFilter, defaultRange, rangeParams } from '@/components/shared/DateRangeFilter';
import { Badge, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { fmtDay, fmtMonth, money, num, pct } from '@/lib/format';
import type { ConsumptionSeries, DashboardOverview, MonthlyExpensePoint, TimeDistribution, Trends } from '@/lib/types';

const ChartSkeleton = () => <Skeleton className="h-64 w-full" />;

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wider text-muted-foreground first:mt-0">{children}</h2>;
}

function Overview() {
  const { currency } = useAuth();
  const q = useQuery({ queryKey: ['dashboard', 'overview'], queryFn: () => api.get<DashboardOverview>('/dashboard/overview') });
  const m = (p: number, opts?: { decimals?: boolean }) => money(p, currency, opts);
  return (
    <QueryState query={q} skeleton={<StatSkeletonGrid n={12} />}>
      {(d) => {
        const c = d.consumption;
        const f = d.financial;
        const diff = c.today - c.yesterday;
        return (
          <>
            <SectionTitle>Consumption overview</SectionTitle>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
              <StatCard label="Today" value={num(c.today)} icon={<Cigarette className="h-5 w-5" />} tone="primary" sub={`${num(c.yesterday)} yesterday`}
                delta={{ value: diff === 0 ? 'same as yesterday' : `${diff > 0 ? '+' : ''}${diff}`, direction: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat', goodWhen: 'down' }} />
              <StatCard label="This week" value={num(c.week)} icon={<CalendarRange className="h-5 w-5" />} sub="Since Monday" />
              <StatCard label="This month" value={num(c.month)} icon={<CalendarDays className="h-5 w-5" />} />
              <StatCard label="Average per day" value={num(c.averagePerDay, 1)} icon={<Activity className="h-5 w-5" />} sub={`over ${num(c.trackedDays)} tracked days`} />
              <StatCard label="Highest day" value={c.highestDay ? num(c.highestDay.count) : '—'} icon={<Trophy className="h-5 w-5" />} sub={c.highestDay ? fmtDay(c.highestDay.date, 'DD MMM YYYY') : 'No data yet'} />
              <StatCard label="Stock available" value={num(c.stock)} icon={<Package className="h-5 w-5" />} tone={c.stock <= 5 ? 'warning' : 'accent'} sub={c.stock <= 5 ? 'Running low' : 'cigarettes in inventory'} />
            </div>
            <SectionTitle>Financial overview</SectionTitle>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
              <StatCard label="Total spent" value={m(f.totalSpent)} icon={<Wallet className="h-5 w-5" />} tone="primary" sub="lifetime purchases" />
              <StatCard label="Spent this month" value={m(f.spentThisMonth)} icon={<CalendarDays className="h-5 w-5" />} />
              <StatCard label="Spent this week" value={m(f.spentThisWeek)} icon={<CalendarRange className="h-5 w-5" />} />
              <StatCard label="Average daily expense" value={m(f.averageDailyExpense)} icon={<Banknote className="h-5 w-5" />} sub="consumption cost per day" />
              <StatCard label="Avg cost per cigarette" value={m(f.averageCostPerCigarette, { decimals: true })} icon={<Cigarette className="h-5 w-5" />} />
              <StatCard label="Estimated monthly spend" value={m(f.estimatedMonthlySpend)} icon={<Flame className="h-5 w-5" />} tone="warning" sub="Estimate · based on your last 30 days" />
            </div>
          </>
        );
      }}
    </QueryState>
  );
}

function DailyChart() {
  const [range, setRange] = useState(defaultRange('30'));
  const params = rangeParams(range);
  const q = useQuery({
    queryKey: ['dashboard', 'consumption', params],
    queryFn: () => api.get<ConsumptionSeries>('/dashboard/consumption', params),
    enabled: range.mode !== 'custom' || Boolean(range.from && range.to),
  });
  return (
    <ChartCard title="Daily consumption" description="Cigarettes smoked per day" className="xl:col-span-2" actions={<DateRangeFilter value={range} onChange={setRange} />}>
      <QueryState query={q} skeleton={<ChartSkeleton />}>
        {(d) => (
          <div className="h-64 w-full" role="img" aria-label="Daily consumption chart">
            <ResponsiveContainer>
              <AreaChart data={d.series} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="gDaily" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS.primary} stopOpacity={0.45} />
                    <stop offset="100%" stopColor={COLORS.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="date" {...axisProps} tickFormatter={(v) => fmtDay(v)} minTickGap={24} />
                <YAxis {...axisProps} allowDecimals={false} />
                <Tooltip content={<ChartTooltip labelFormatter={(l) => fmtDay(l, 'ddd, DD MMM YYYY')} />} />
                <Area type="monotone" dataKey="count" name="Cigarettes" stroke={COLORS.primary} strokeWidth={2.5} fill="url(#gDaily)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </QueryState>
    </ChartCard>
  );
}

function MonthlyExpenseChart() {
  const { currency } = useAuth();
  const q = useQuery({ queryKey: ['dashboard', 'expenses', 6], queryFn: () => api.get<{ months: number; series: MonthlyExpensePoint[] }>('/dashboard/expenses', { months: 6 }) });
  return (
    <ChartCard title="Monthly expenses" description="Cigarette purchases per month">
      <QueryState query={q} skeleton={<ChartSkeleton />}>
        {(d) => (
          <div className="h-64 w-full" role="img" aria-label="Monthly expense chart">
            <ResponsiveContainer>
              <BarChart data={d.series} margin={{ left: -10, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="month" {...axisProps} tickFormatter={(v) => fmtMonth(v, 'MMM')} />
                <YAxis {...axisProps} tickFormatter={(v) => money(v, currency, { compact: true })} />
                <Tooltip cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} content={
                  <ChartTooltip labelFormatter={(l, p) => `${fmtMonth(l)}${p?.changePercent != null ? ` (${pct(p.changePercent)} vs prev.)` : ''}`}
                    valueFormatter={(v) => money(v, currency)} />} />
                <Bar dataKey="amount" name="Spent" fill={COLORS.accent} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </QueryState>
    </ChartCard>
  );
}

function TimeChart() {
  const q = useQuery({ queryKey: ['dashboard', 'time-distribution'], queryFn: () => api.get<TimeDistribution>('/dashboard/time-distribution', { range: 90 }) });
  return (
    <ChartCard title="Time of day" description="When you smoke most (last 90 days)" className="xl:col-span-2">
      <QueryState query={q} skeleton={<ChartSkeleton />}>
        {(d) => {
          const max = Math.max(1, ...d.periods.map((p) => p.count));
          return (
            <div className="space-y-4">
              <div className="h-48 w-full" role="img" aria-label="Hourly distribution chart">
                <ResponsiveContainer>
                  <BarChart data={d.hourly} margin={{ left: -20, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="hour" {...axisProps} tickFormatter={(h) => `${h}`} interval={2} />
                    <YAxis {...axisProps} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} content={<ChartTooltip labelFormatter={(_, p) => p?.label} />} />
                    <Bar dataKey="count" name="Cigarettes" fill={COLORS.primary} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {d.periods.map((p) => (
                  <div key={p.key} className="rounded-xl bg-muted/50 p-3">
                    <p className="text-xs text-muted-foreground">{p.label}</p>
                    <p className="tabular text-lg font-semibold">{num(p.count)}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-background/60">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${(p.count / max) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }}
      </QueryState>
    </ChartCard>
  );
}

function TrendCharts() {
  const q = useQuery({ queryKey: ['dashboard', 'trends', 60], queryFn: () => api.get<Trends>('/dashboard/trends', { range: 60 }) });
  return (
    <>
      <ChartCard title="Weekday comparison" description="Average cigarettes by weekday (last 60 days)">
        <QueryState query={q} skeleton={<ChartSkeleton />}>
          {(d) => {
            const top = Math.max(...d.weekdays.map((w) => w.average));
            return (
              <div className="h-64 w-full" role="img" aria-label="Weekday comparison chart">
                <ResponsiveContainer>
                  <BarChart data={d.weekdays} margin={{ left: -20, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="short" {...axisProps} />
                    <YAxis {...axisProps} />
                    <Tooltip cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} content={<ChartTooltip labelFormatter={(_, p) => p?.weekday} valueFormatter={(v) => `${v} / day`} />} />
                    <Bar dataKey="average" name="Average" radius={[6, 6, 0, 0]}>
                      {d.weekdays.map((w) => <Cell key={w.weekday} fill={w.average === top && top > 0 ? COLORS.warning : COLORS.primary} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            );
          }}
        </QueryState>
      </ChartCard>
      <ChartCard title="Consumption trend" className="xl:col-span-3" description="Daily count with 7-day moving average"
        actions={q.data && <TrendBadge t={q.data} />}>
        <QueryState query={q} skeleton={<ChartSkeleton />}>
          {(d) => (
            <div className="h-64 w-full" role="img" aria-label="Consumption trend chart">
              <ResponsiveContainer>
                <LineChart data={d.series} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="date" {...axisProps} tickFormatter={(v) => fmtDay(v)} minTickGap={28} />
                  <YAxis {...axisProps} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip labelFormatter={(l) => fmtDay(l, 'ddd, DD MMM YYYY')} />} />
                  <Line type="monotone" dataKey="count" name="Daily" stroke={COLORS.muted} strokeOpacity={0.6} strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="movingAverage" name="7-day average" stroke={COLORS.accent} strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </QueryState>
      </ChartCard>
    </>
  );
}

function TrendBadge({ t }: { t: Trends }) {
  const map = {
    DECREASING: { v: 'accent' as const, icon: TrendingDown, text: 'Trending down' },
    INCREASING: { v: 'warning' as const, icon: TrendingUp, text: 'Trending up' },
    STABLE: { v: 'muted' as const, icon: Activity, text: 'Holding steady' },
  }[t.direction];
  const Icon = map.icon;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={map.v}><Icon className="h-3 w-3" /> {map.text} ({pct(t.trendPercent)} over period)</Badge>
      {t.changePercent !== null && <Badge variant="muted">Last {t.recentPeriodDays}d {pct(t.changePercent)} vs previous</Badge>}
    </div>
  );
}

export default function Dashboard() {
  const { openQuickLog } = useQuickLog();
  const { user, viewing, readOnly } = useAuth();
  const o = useQuery({ queryKey: ['dashboard', 'overview'], queryFn: () => api.get<DashboardOverview>('/dashboard/overview') });
  const empty = o.data && o.data.consumption.total === 0 && o.data.financial.totalSpent === 0;

  return (
    <div>
      <PageHeader title={viewing ? `${viewing.name.split(' ')[0]}'s dashboard` : `Hello, ${user.name.split(' ')[0]}`} description={viewing ? 'Read-only view of their habits and spending.' : 'Your habits and spending at a glance.'}
        actions={readOnly ? undefined : <Button onClick={openQuickLog} className="lg:hidden"><Plus className="h-4 w-4" /> Quick log</Button>} />
      {empty ? (
        <EmptyState title="Nothing recorded yet" description="Add a purchase and log your first cigarette to see your dashboard come alive."
          action={readOnly ? undefined : <Button onClick={openQuickLog}><Plus className="h-4 w-4" /> Quick log</Button>} />
      ) : (
        <>
          <Overview />
          <SectionTitle>Charts</SectionTitle>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <DailyChart />
            <MonthlyExpenseChart />
            <TimeChart />
            <TrendCharts />
          </div>
        </>
      )}
    </div>
  );
}
