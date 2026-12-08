import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Clock, Flame, Moon, Sun, Sunrise, Sunset, Timer, Trophy } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { ChartCard, EmptyState, PageHeader, QueryState, StatCard } from '@/components/shared/blocks';
import { COLORS, ChartTooltip, axisProps } from '@/components/shared/chart';
import { DateRangeFilter, defaultRange, rangeParams } from '@/components/shared/DateRangeFilter';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Segmented, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui/misc';
import { fmtDay, fmtDuration, fmtMonth, money, num, pct } from '@/lib/format';
import type { DailyAnalytics, HourlyAnalytics, MonthlyAnalytics, Records, WeeklyAnalytics } from '@/lib/types';
import { cn } from '@/lib/utils';

type Tab = 'daily' | 'time' | 'weekly' | 'monthly' | 'records';
const ChartSkeleton = () => <Skeleton className="h-64 w-full" />;

function Change({ v, goodWhen = 'down' }: { v: number | null; goodWhen?: 'up' | 'down' }) {
  if (v === null || v === 0) return <span className="text-muted-foreground">{v === 0 ? '0%' : '—'}</span>;
  const good = (v < 0) === (goodWhen === 'down');
  return <span className={cn('font-medium', good ? 'text-accent' : 'text-warning')}>{pct(v)}</span>;
}

function Daily() {
  const { currency } = useAuth();
  const [range, setRange] = useState(defaultRange('30'));
  const params = rangeParams(range);
  const q = useQuery({
    queryKey: ['analytics', 'daily', params],
    queryFn: () => api.get<DailyAnalytics>('/analytics/daily', params),
    enabled: range.mode !== 'custom' || Boolean(range.from && range.to),
  });
  return (
    <div className="space-y-4">
      <DateRangeFilter value={range} onChange={setRange} />
      <QueryState query={q} skeleton={<ChartSkeleton />}>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <StatCard label="Total smoked" value={num(d.summary.total)} sub={`${num(d.summary.averagePerDay, 1)} / day`} icon={<Flame className="h-5 w-5" />} tone="primary" />
              <StatCard label="Consumption cost" value={money(d.summary.totalCost, currency)} icon={<Clock className="h-5 w-5" />} />
              <StatCard label="Max in one day" value={d.summary.maxInOneDay ? num(d.summary.maxInOneDay.count) : '—'} sub={d.summary.maxInOneDay ? fmtDay(d.summary.maxInOneDay.date, 'DD MMM YYYY') : undefined} icon={<Trophy className="h-5 w-5" />} tone="warning" />
              <StatCard label="Avg gap" value={fmtDuration(d.summary.averageGapMinutes)} sub="between cigarettes" icon={<Timer className="h-5 w-5" />} tone="accent" />
            </div>
            <ChartCard title="Cigarettes per day">
              <div className="h-64 w-full" role="img" aria-label="Daily cigarettes chart">
                <ResponsiveContainer>
                  <BarChart data={d.days} margin={{ left: -20, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="date" {...axisProps} tickFormatter={(v) => fmtDay(v)} minTickGap={24} />
                    <YAxis {...axisProps} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} content={<ChartTooltip labelFormatter={(l) => fmtDay(l, 'ddd, DD MMM YYYY')} />} />
                    <Bar dataKey="count" name="Cigarettes" fill={COLORS.primary} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
            <Card>
              <CardContent className="p-2 pt-2">
                <div className="max-h-[28rem] overflow-y-auto">
                  <Table>
                    <THead><TR><TH>Date</TH><TH className="text-right">Count</TH><TH className="text-right">Cost</TH><TH className="text-right">Sessions</TH><TH>First</TH><TH>Last</TH><TH className="text-right">Avg gap</TH></TR></THead>
                    <TBody>
                      {[...d.days].reverse().map((r) => (
                        <TR key={r.date}>
                          <TD>{fmtDay(r.date, 'ddd, DD MMM')}</TD>
                          <TD className="tabular text-right font-medium">{num(r.count)}</TD>
                          <TD className="tabular text-right">{money(r.cost, currency)}</TD>
                          <TD className="tabular text-right">{r.sessions}</TD>
                          <TD className="tabular">{r.firstTime ?? '—'}</TD>
                          <TD className="tabular">{r.lastTime ?? '—'}</TD>
                          <TD className="tabular text-right">{fmtDuration(r.averageGapMinutes)}</TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </QueryState>
    </div>
  );
}

const PERIOD_ICON: Record<string, typeof Sun> = { EARLY_MORNING: Sunrise, MORNING: Sun, AFTERNOON: Sun, EVENING: Sunset, NIGHT: Moon };

function TimeOfDay() {
  const [range, setRange] = useState(defaultRange('90'));
  const params = rangeParams(range);
  const q = useQuery({
    queryKey: ['analytics', 'hourly', params],
    queryFn: () => api.get<HourlyAnalytics>('/analytics/hourly', params),
    enabled: range.mode !== 'custom' || Boolean(range.from && range.to),
  });
  return (
    <div className="space-y-4">
      <DateRangeFilter value={range} onChange={setRange} />
      <QueryState query={q} skeleton={<ChartSkeleton />}>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              {d.periods.map((p) => {
                const Icon = PERIOD_ICON[p.key] ?? Sun;
                const top = d.mostActive?.key === p.key;
                return (
                  <Card key={p.key} className={cn(top && 'border-primary/60 ring-1 ring-primary/40')}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between"><Icon className="h-4 w-4 text-muted-foreground" />{top && <Badge>Most active</Badge>}</div>
                      <p className="mt-2 text-xs font-medium">{p.label}</p>
                      <p className="text-[11px] text-muted-foreground">{p.range}</p>
                      <p className="tabular mt-1 text-xl font-semibold">{num(p.count)}</p>
                      <p className="text-xs text-muted-foreground">{p.percent}%</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <StatCard label="Peak hour" value={d.peakHour === null ? '—' : `${String(d.peakHour).padStart(2, '0')}:00`} icon={<Clock className="h-5 w-5" />} tone="primary" />
              <StatCard label="Avg time between cigarettes" value={fmtDuration(d.averageGapMinutes)} icon={<Timer className="h-5 w-5" />} tone="accent" />
            </div>
            <ChartCard title="Hourly distribution" description="Cigarettes by hour of the day (your timezone)">
              <div className="h-64 w-full" role="img" aria-label="Hourly distribution chart">
                <ResponsiveContainer>
                  <BarChart data={d.hourly} margin={{ left: -20, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="hour" {...axisProps} interval={1} />
                    <YAxis {...axisProps} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} content={<ChartTooltip labelFormatter={(_, p) => p?.label} />} />
                    <Bar dataKey="count" name="Cigarettes" radius={[4, 4, 0, 0]}>
                      {d.hourly.map((h) => <Cell key={h.hour} fill={h.hour === d.peakHour ? COLORS.warning : COLORS.primary} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </>
        )}
      </QueryState>
    </div>
  );
}

function Weekly() {
  const { currency } = useAuth();
  const q = useQuery({ queryKey: ['analytics', 'weekly', 12], queryFn: () => api.get<WeeklyAnalytics>('/analytics/weekly', { weeks: 12 }) });
  return (
    <QueryState query={q} skeleton={<ChartSkeleton />}>
      {(d) => (
        <div className="space-y-4">
          <StatCard label="Most active weekday" value={d.mostActiveWeekday ?? '—'} sub="across the last 12 weeks" icon={<Trophy className="h-5 w-5" />} tone="warning" />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ChartCard title="Weekly totals" description="Cigarettes per week (week starts Monday)">
              <div className="h-64 w-full" role="img" aria-label="Weekly totals chart">
                <ResponsiveContainer>
                  <BarChart data={d.weeks} margin={{ left: -20, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="weekStart" {...axisProps} tickFormatter={(v) => fmtDay(v)} />
                    <YAxis {...axisProps} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} content={<ChartTooltip labelFormatter={(l) => `Week of ${fmtDay(l, 'DD MMM YYYY')}`} />} />
                    <Bar dataKey="total" name="Cigarettes" fill={COLORS.primary} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
            <ChartCard title="By weekday" description="Total over the period">
              <div className="h-64 w-full" role="img" aria-label="Weekday totals chart">
                <ResponsiveContainer>
                  <BarChart data={d.weekdayTotals.map((w) => ({ ...w, short: w.weekday.slice(0, 3) }))} margin={{ left: -20, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="short" {...axisProps} />
                    <YAxis {...axisProps} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'hsl(var(--muted) / 0.4)' }} content={<ChartTooltip labelFormatter={(_, p) => p?.weekday} />} />
                    <Bar dataKey="total" name="Cigarettes" fill={COLORS.accent} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>
          <Card>
            <CardContent className="p-2 pt-2">
              <Table>
                <THead><TR><TH>Week of</TH><TH className="text-right">Total</TH><TH className="text-right">Avg / day</TH><TH className="text-right">Consumption cost</TH><TH className="text-right">Purchases</TH><TH>Top weekday</TH><TH className="text-right">vs prev. week</TH></TR></THead>
                <TBody>
                  {[...d.weeks].reverse().map((w) => (
                    <TR key={w.weekStart}>
                      <TD>{fmtDay(w.weekStart, 'DD MMM YYYY')} {w.isCurrent && <Badge className="ml-1">This week</Badge>}</TD>
                      <TD className="tabular text-right font-medium">{num(w.total)}</TD>
                      <TD className="tabular text-right">{num(w.averagePerDay, 1)}</TD>
                      <TD className="tabular text-right">{money(w.consumptionCost, currency)}</TD>
                      <TD className="tabular text-right">{money(w.purchaseSpend, currency)}</TD>
                      <TD>{w.mostActiveWeekday ?? '—'}</TD>
                      <TD className="tabular text-right"><Change v={w.changePercent} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </QueryState>
  );
}

function Monthly() {
  const { currency } = useAuth();
  const q = useQuery({ queryKey: ['analytics', 'monthly', 12], queryFn: () => api.get<MonthlyAnalytics>('/analytics/monthly', { months: 12 }) });
  return (
    <QueryState query={q} skeleton={<ChartSkeleton />}>
      {(d) => (
        <div className="space-y-4">
          <ChartCard title="Monthly comparison" description="Cigarettes (bars) vs purchase spend and consumption cost (lines)">
            <div className="h-72 w-full" role="img" aria-label="Monthly comparison chart">
              <ResponsiveContainer>
                <ComposedChart data={d.months} margin={{ left: -10, right: 0, top: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="month" {...axisProps} tickFormatter={(v) => fmtMonth(v, 'MMM')} />
                  <YAxis yAxisId="l" {...axisProps} allowDecimals={false} />
                  <YAxis yAxisId="r" orientation="right" {...axisProps} tickFormatter={(v) => money(v, currency, { compact: true })} />
                  <Tooltip content={<ChartTooltip labelFormatter={(l) => fmtMonth(l)} valueFormatter={(v, n) => (n === 'Cigarettes' ? num(v) : money(v, currency))} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="l" dataKey="total" name="Cigarettes" fill={COLORS.primary} radius={[6, 6, 0, 0]} />
                  <Line yAxisId="r" type="monotone" dataKey="purchaseSpend" name="Purchase spend" stroke={COLORS.accent} strokeWidth={2.5} dot={false} />
                  <Line yAxisId="r" type="monotone" dataKey="consumptionCost" name="Consumption cost" stroke={COLORS.warning} strokeWidth={2.5} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
          <Card>
            <CardContent className="p-2 pt-2">
              <Table>
                <THead><TR><TH>Month</TH><TH className="text-right">Total</TH><TH className="text-right">Avg / day</TH><TH className="text-right">Purchase spend</TH><TH className="text-right">Consumption cost</TH><TH className="text-right">Change</TH></TR></THead>
                <TBody>
                  {[...d.months].reverse().map((m) => (
                    <TR key={m.month}>
                      <TD>{fmtMonth(m.month)}</TD>
                      <TD className="tabular text-right font-medium">{num(m.total)}</TD>
                      <TD className="tabular text-right">{num(m.averagePerDay, 1)}</TD>
                      <TD className="tabular text-right">{money(m.purchaseSpend, currency)}</TD>
                      <TD className="tabular text-right">{money(m.consumptionCost, currency)}</TD>
                      <TD className="tabular text-right">
                        {m.changeAbsolute === null ? '—' : <>{m.changeAbsolute > 0 ? '+' : ''}{m.changeAbsolute} (<Change v={m.changePercent} />)</>}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </QueryState>
  );
}

function RecordsTab() {
  const q = useQuery({ queryKey: ['analytics', 'records'], queryFn: () => api.get<Records>('/analytics/records') });
  return (
    <QueryState query={q} skeleton={<ChartSkeleton />} isEmpty={(r) => !r.hasData} empty={<EmptyState title="No records yet" description="Personal records appear once you've logged some entries." />}>
      {(r) => (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
          <StatCard label="Longest gap between cigarettes" value={fmtDuration(r.longestGap?.minutes)} icon={<Timer className="h-5 w-5" />} tone="accent"
            sub={r.longestGap ? `${fmtDay(r.longestGap.from, 'DD MMM')} → ${fmtDay(r.longestGap.to, 'DD MMM')}` : undefined} />
          <StatCard label="Lowest consumption day" value={r.lowestDay ? num(r.lowestDay.count) : '—'} icon={<Trophy className="h-5 w-5" />} tone="accent" sub={r.lowestDay ? fmtDay(r.lowestDay.date, 'DD MMM YYYY') : undefined} />
          <StatCard label="Highest consumption day" value={r.highestDay ? num(r.highestDay.count) : '—'} icon={<Flame className="h-5 w-5" />} tone="warning" sub={r.highestDay ? fmtDay(r.highestDay.date, 'DD MMM YYYY') : undefined} />
          <StatCard label="Lowest complete week" value={r.lowestWeek ? num(r.lowestWeek.count) : '—'} icon={<Trophy className="h-5 w-5" />} tone="accent" sub={r.lowestWeek ? `Week of ${fmtDay(r.lowestWeek.weekStart, 'DD MMM YYYY')}` : 'No complete week yet'} />
          {r.bestReductionStreak && (
            <StatCard label="Best reduction streak" value={`${r.bestReductionStreak.length} day${r.bestReductionStreak.length === 1 ? '' : 's'}`} icon={<Flame className="h-5 w-5" />} tone="primary"
              sub={`Days at or below ${r.bestReductionStreak.threshold} (your ${r.bestReductionStreak.basis})${r.bestReductionStreak.length ? `, ${fmtDay(r.bestReductionStreak.from, 'DD MMM')} → ${fmtDay(r.bestReductionStreak.to, 'DD MMM')}` : ''}`} />
          )}
        </div>
      )}
    </QueryState>
  );
}

export default function Analytics() {
  const [tab, setTab] = useState<Tab>('daily');
  return (
    <div>
      <PageHeader title="Analytics" description="Understand your patterns in detail." />
      <div className="-mx-4 mb-5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:px-0">
        <Segmented<Tab> value={tab} onChange={setTab} options={[
          { value: 'daily', label: 'Daily' }, { value: 'time', label: 'Time of day' }, { value: 'weekly', label: 'Weekly' },
          { value: 'monthly', label: 'Monthly' }, { value: 'records', label: 'Records' },
        ]} />
      </div>
      {tab === 'daily' && <Daily />}
      {tab === 'time' && <TimeOfDay />}
      {tab === 'weekly' && <Weekly />}
      {tab === 'monthly' && <Monthly />}
      {tab === 'records' && <RecordsTab />}
    </div>
  );
}
