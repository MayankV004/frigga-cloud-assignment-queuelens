import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from '../components/layout/AppShell.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { RegisterPage } from '../features/auth/RegisterPage.jsx';
import { DashboardPage } from '../features/dashboard/DashboardPage.jsx';
import { DLQPage } from '../features/jobs/DLQPage.jsx';
import { JobDetailsPage } from '../features/jobs/JobDetailsPage.jsx';
import { JobsPage } from '../features/jobs/JobsPage.jsx';
import { NotFoundPage } from '../features/not-found/NotFoundPage.jsx';
import { useCurrentUser } from '../hooks/useCurrentUser.js';

const LandingPage = lazy(() => import('../features/landing/LandingPage.jsx'));

const UiKitchenSinkPage = import.meta.env.DEV
  ? lazy(() => import('../features/dev/UiKitchenSinkPage.jsx'))
  : null;

function ProtectedRoute({ children }) {
  const { user, isLoading } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] p-6">
        <Skeleton variant="row" count={4} />
      </div>
    );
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
    <Routes>
      <Route
        path="/"
        element={
          <Suspense
            fallback={
              <div className="min-h-screen bg-[var(--bg)] p-6">
                <Skeleton variant="panel" />
              </div>
            }
          >
            <LandingPage />
          </Suspense>
        }
      />

      {UiKitchenSinkPage && (
        <Route
          path="/__ui"
          element={
            <Suspense
              fallback={
                <div className="min-h-screen bg-[var(--bg)] p-6">
                  <Skeleton variant="row" count={4} />
                </div>
              }
            >
              <UiKitchenSinkPage />
            </Suspense>
          }
        />
      )}

      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />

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
  );
}
