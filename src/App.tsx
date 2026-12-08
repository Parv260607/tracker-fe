import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { QuickLogProvider } from '@/components/layout/QuickLogContext';
import { AuthProvider, useFamilyQuery, useMeQuery } from '@/hooks/useAuth';
import { getToken } from '@/lib/api';
import { ErrorState } from '@/components/shared/blocks';
import { Skeleton } from '@/components/ui/misc';
import Login from '@/pages/Login';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const SmokingHistory = lazy(() => import('@/pages/SmokingHistory'));
const Purchases = lazy(() => import('@/pages/Purchases'));
const Inventory = lazy(() => import('@/pages/Inventory'));
const Analytics = lazy(() => import('@/pages/Analytics'));
const Expenses = lazy(() => import('@/pages/Expenses'));
const CalendarPage = lazy(() => import('@/pages/CalendarPage'));
const Goals = lazy(() => import('@/pages/Goals'));
const Settings = lazy(() => import('@/pages/Settings'));

const PageFallback = () => (
  <div className="space-y-4">
    <Skeleton className="h-8 w-48" />
    <Skeleton className="h-64 w-full" />
  </div>
);

function Protected() {
  const me = useMeQuery();
  const family = useFamilyQuery(Boolean(me.data));
  if (!getToken()) return <Navigate to="/login" replace />;
  if (me.isLoading || (me.data && family.isLoading)) return <div className="grid min-h-dvh place-items-center"><Skeleton className="h-10 w-40" /></div>;
  if (me.isError || !me.data) return <div className="grid min-h-dvh place-items-center"><ErrorState error={me.error} onRetry={() => me.refetch()} /></div>;
  return (
    <AuthProvider user={me.data} family={family.data ?? null}>
      <QuickLogProvider>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="history" element={<SmokingHistory />} />
              <Route path="purchases" element={<Purchases />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="expenses" element={<Expenses />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="goals" element={<Goals />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </QuickLogProvider>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/*" element={<Protected />} />
    </Routes>
  );
}
