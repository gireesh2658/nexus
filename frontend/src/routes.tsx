import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';

import { AppLayout } from './components/layout/AppLayout';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Meetings = lazy(() => import('./pages/Meetings'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Settings = lazy(() => import('./pages/Settings'));
const MeetingLobby = lazy(() => import('./pages/MeetingLobby'));
const MeetingRoom = lazy(() => import('./pages/MeetingRoom'));
const MeetingSummary = lazy(() => import('./pages/MeetingSummary'));
const DesignSystem = lazy(() => import('./pages/DesignSystem'));

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const AppRoutes = () => {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-muted)] flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-2 border-[var(--accent-live)] border-t-transparent rounded-full animate-spin" />
          <span className="text-[12px] font-mono">Loading view...</span>
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {import.meta.env.DEV && <Route path="/design-system" element={<DesignSystem />} />}

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Dashboard />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/meetings"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Meetings />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/analytics"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Analytics />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Settings />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/lobby/:roomId"
          element={
            <ProtectedRoute>
              <MeetingLobby />
            </ProtectedRoute>
          }
        />

        <Route
          path="/room/:id"
          element={
            <ProtectedRoute>
              <MeetingRoom />
            </ProtectedRoute>
          }
        />

        <Route
          path="/meeting/:id/summary"
          element={
            <ProtectedRoute>
              <MeetingSummary />
            </ProtectedRoute>
          }
        />
        <Route
          path="/meetings/:id/summary"
          element={
            <ProtectedRoute>
              <MeetingSummary />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
