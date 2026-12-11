import { useEffect } from 'react';
import AppRoutes from './routes';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import { authService } from './services/authService';
import axios from 'axios';

function App() {
  const { isInitialized, setInitialized, login, setToken } = useAuthStore();
  // Hydrate document data-theme and reduced-motion attributes on startup
  useThemeStore();

  useEffect(() => {
    const initAuth = async () => {
      try {
        const { data } = await axios.post(
          (import.meta.env.VITE_SIGNAL_URL || '') + '/api/auth/refresh',
          {},
          { withCredentials: true }
        );

        if (data.token) {
          setToken(data.token);
          const meData = await authService.getMe();
          login(meData.user, data.token);
        }
      } catch {
        useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
      } finally {
        setInitialized(true);
      }
    };

    if (!isInitialized) {
      void initAuth();
    }
  }, [isInitialized, login, setInitialized, setToken]);

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-muted)] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-2 border-[var(--accent-live)] border-t-transparent rounded-full animate-spin" />
        <p className="text-[13px] font-mono">Initializing session...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] font-sans">
      <AppRoutes />
    </div>
  );
}

export default App;
