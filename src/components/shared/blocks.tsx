import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { AlertTriangle, Inbox, RefreshCw, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/api';

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <div className="rounded-full bg-muted p-3 text-muted-foreground">{icon ?? <Inbox className="h-6 w-6" />}</div>
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center" role="alert">
      <div className="rounded-full bg-destructive/15 p-3 text-destructive"><AlertTriangle className="h-6 w-6" /></div>
      <p className="font-medium">Couldn't load this</p>
      <p className="max-w-sm text-sm text-muted-foreground">{errorMessage(error)}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw className="h-3.5 w-3.5" /> Try again</Button>}
    </div>
  );
}

/** Renders loading skeleton / error / data for a react-query result. */
export function QueryState<T>({
  query, children, skeleton, isEmpty, empty,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
  skeleton?: ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
}) {
  if (query.isLoading) return <>{skeleton ?? <Skeleton className="h-40 w-full" />}</>;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (query.data === undefined) return null;
  if (isEmpty?.(query.data)) return <>{empty}</>;
  return <>{children(query.data)}</>;
}

export function StatCard({
  label, value, sub, icon, tone = 'default', loading, delta,
}: {
  label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; loading?: boolean;
  tone?: 'default' | 'accent' | 'warning' | 'primary'; delta?: { value: string; direction: 'up' | 'down' | 'flat'; goodWhen?: 'down' | 'up' };
}) {
  const toneCls = { default: 'bg-muted text-muted-foreground', primary: 'bg-primary/15 text-primary', accent: 'bg-accent/15 text-accent', warning: 'bg-warning/15 text-warning' }[tone];
  const good = delta ? (delta.direction === 'flat' ? null : delta.direction === (delta.goodWhen ?? 'down')) : null;
  const DeltaIcon = delta?.direction === 'up' ? TrendingUp : delta?.direction === 'down' ? TrendingDown : Minus;
  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-primary/5 blur-2xl" />
      <CardContent className="flex items-start justify-between gap-2 p-4 sm:gap-3 sm:p-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          {loading ? <Skeleton className="mt-2 h-8 w-24" /> : <p className="tabular mt-1 truncate text-xl font-semibold tracking-tight sm:mt-1.5 sm:text-2xl">{value}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {sub && <span>{sub}</span>}
            {delta && !loading && (
              <span className={cn('inline-flex items-center gap-0.5 font-medium', good === null ? '' : good ? 'text-accent' : 'text-warning')}>
                <DeltaIcon className="h-3 w-3" /> {delta.value}
              </span>
            )}
          </div>
        </div>
        {icon && <div className={cn("hidden shrink-0 rounded-xl p-2.5 sm:block", toneCls)}>{icon}</div>}
      </CardContent>
    </Card>
  );
}

export function ChartCard({
  title, description, actions, children, className,
}: { title: string; description?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription className="mt-1">{description}</CardDescription>}
        </div>
        {actions}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export const StatSkeletonGrid = ({ n = 6 }: { n?: number }) => (
  <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
    {Array.from({ length: n }, (_, i) => <Skeleton key={i} className="h-[104px] rounded-2xl" />)}
  </div>
);
