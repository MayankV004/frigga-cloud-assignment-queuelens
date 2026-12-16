import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from '../components/layout/AppShell.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { AuthLayout } from '../features/auth/AuthLayout.jsx';
import { useCurrentUser } from '../hooks/useCurrentUser.js';

const LandingPage = lazy(() => import('../features/landing/LandingPage.jsx'));
const LoginPage = lazy(() =>
  import('../features/auth/LoginPage.jsx').then((m) => ({
    default: m.LoginPage,
  }))
);
const RegisterPage = lazy(() =>
  import('../features/auth/RegisterPage.jsx').then((m) => ({
    default: m.RegisterPage,
  }))
);
const DashboardPage = lazy(() =>
  import('../features/dashboard/DashboardPage.jsx').then((m) => ({
    default: m.DashboardPage,
  }))
);
const JobsPage = lazy(() =>
  import('../features/jobs/JobsPage.jsx').then((m) => ({
    default: m.JobsPage,
  }))
);
const JobDetailsPage = lazy(() =>
  import('../features/jobs/JobDetailsPage.jsx').then((m) => ({
    default: m.JobDetailsPage,
  }))
);
const DLQPage = lazy(() =>
  import('../features/jobs/DLQPage.jsx').then((m) => ({ default: m.DLQPage }))
);
const NotFoundPage = lazy(() =>
  import('../features/not-found/NotFoundPage.jsx').then((m) => ({
    default: m.NotFoundPage,
  }))
);

const UiKitchenSinkPage = import.meta.env.DEV
  ? lazy(() => import('../features/dev/UiKitchenSinkPage.jsx'))
  : null;

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[var(--bg)] p-6">
      <Skeleton variant="row" count={4} />
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, isLoading } = useCurrentUser();

  if (isLoading) {
    return <RouteFallback />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, isLoading } = useCurrentUser();

  if (isLoading) {
    return null;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />

        {UiKitchenSinkPage && (
          <Route path="/__ui" element={<UiKitchenSinkPage />} />
        )}

        <Route
          element={
            <PublicOnlyRoute>
              <AuthLayout />
            </PublicOnlyRoute>
          }
        >
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:jobId" element={<JobDetailsPage />} />
          <Route path="/dead-letters" element={<DLQPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
