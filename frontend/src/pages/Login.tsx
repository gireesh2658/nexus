import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Sun, Moon } from 'lucide-react';
import toast from 'react-hot-toast';
import { authService } from '../services/authService';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { NexusMark } from '../components/icons/NexusIcons';
import { MOTION_DURATIONS, MOTION_EASINGS } from '../utils/motion';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const { theme, toggleTheme, isMotionReduced } = useThemeStore();
  const reduced = isMotionReduced();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: typeof errors = {};
    if (!email.trim()) newErrors.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) newErrors.email = 'Enter a valid email address';

    if (!password) newErrors.password = 'Password is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    try {
      setIsLoading(true);
      const res = await authService.login({ email: email.trim(), password });
      login(res.user, res.token);
      toast.success('Signed in');
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        (err instanceof Error ? err.message : 'Unable to sign in');
      setErrors({ form: msg });
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex flex-col">
      <header className="px-4 sm:px-6 h-16 flex items-center justify-between max-w-[1160px] w-full mx-auto">
        <Link to="/" className="inline-flex items-center gap-2.5 min-h-[44px]">
          <NexusMark className="w-6 h-6" />
          <span className="text-[16px] font-semibold tracking-[-0.02em]">Nexus</span>
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="min-w-[44px] min-h-[44px] rounded-sm border border-[var(--border-control)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)] inline-flex items-center justify-center cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION_DURATIONS.base, ease: MOTION_EASINGS.decel }}
          className="w-full max-w-md bg-[var(--surface-1)] border border-[var(--border-control)] rounded-lg p-6 sm:p-8 shadow-matte"
        >
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] mb-1">Sign in to Nexus</h1>
          <p className="text-[14px] text-[var(--ink-muted)] mb-6">
            Enter your account credentials to open your invite-only workspace.
          </p>

          {errors.form && (
            <div
              role="alert"
              className="mb-5 p-3 rounded-sm bg-[var(--surface-2)] border border-[var(--status-danger)] text-[13px] text-[var(--ink-primary)] flex items-center gap-2"
            >
              <span className="w-2 h-2 rounded-xs bg-[var(--status-danger)] shrink-0" aria-hidden="true" />
              <span>{errors.form}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((prev) => ({ ...prev, email: undefined, form: undefined }));
              }}
              placeholder="name@company.com"
              error={errors.email}
              autoComplete="email"
              autoFocus
            />

            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors((prev) => ({ ...prev, password: undefined, form: undefined }));
              }}
              placeholder="Enter password"
              error={errors.password}
              autoComplete="current-password"
            />

            <Button type="submit" isLoading={isLoading} fullWidth size="lg" className="mt-2">
              <span>Sign in</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </form>

          <p className="mt-6 text-center text-[13px] text-[var(--ink-muted)]">
            No account yet?{' '}
            <Link
              to="/register"
              className="font-medium text-[var(--ink-primary)] underline underline-offset-4 hover:text-[var(--ink-muted)]"
            >
              Create workspace account
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
};

export default Login;
