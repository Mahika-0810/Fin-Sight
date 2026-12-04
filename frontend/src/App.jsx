import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './layouts/AppLayout.jsx';
import AuthLayout from './layouts/AuthLayout.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const TransactionsPage = lazy(() => import('./pages/TransactionsPage.jsx'));
const RecurringPage = lazy(() => import('./pages/RecurringPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'));
const BudgetsPage = lazy(() => import('./pages/BudgetsPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
import NotFoundPage from './pages/NotFoundPage.jsx';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './components/RouteGuards.jsx';

// Signed-in pages are loaded on demand, so the landing and login pages do not download
// the charting library and every app screen up front.
function PageLoading() {
  return <div role="status" aria-label="Loading page" className="p-8 text-sm text-slate-400">Loading...</div>;
}

/**
 * Route map. Pages inside <ProtectedRoute> need a valid session; visitors are sent to /login.
 * Login/register are wrapped in <PublicOnlyRoute> so signed-in users skip them.
 */
export default function App() {
  return (
    <Suspense fallback={<PageLoading />}>
    <Routes>
      <Route path="/" element={<LandingPage />} />

      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/budgets" element={<BudgetsPage />} />
        <Route path="/recurring" element={<RecurringPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Route>
      </Route>

      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}
