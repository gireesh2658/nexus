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

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const { theme, toggleTheme, isMotionReduced } = useThemeStore();
  const reduced = isMotionReduced();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '', form: '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Full name is required';

    const cleanHandle = formData.username.trim().toLowerCase();
    if (!cleanHandle) newErrors.username = 'Username is required';
    else if (!/^[a-z0-9_]{3,30}$/.test(cleanHandle))
      newErrors.username = '3–30 chars: lowercase letters, numbers, or underscores';

    if (!formData.email.trim()) newErrors.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim()))
      newErrors.email = 'Enter a valid email address';

    if (!formData.password) newErrors.password = 'Password is required';
    else if (formData.password.length < 8)
      newErrors.password = 'Password must be at least 8 characters';

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    try {
      setIsLoading(true);
      const res = await authService.register({
        name: formData.name.trim(),
        username: cleanHandle,
        email: formData.email.trim(),
        password: formData.password,
      });
      login(res.user, res.token);
      toast.success('Account created');
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        (err instanceof Error ? err.message : 'Registration failed');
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

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION_DURATIONS.base, ease: MOTION_EASINGS.decel }}
          className="w-full max-w-md bg-[var(--surface-1)] border border-[var(--border-control)] rounded-lg p-6 sm:p-8 shadow-matte"
        >
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] mb-1">Create account</h1>
          <p className="text-[14px] text-[var(--ink-muted)] mb-6">
            Register an identity for invite-only rooms and debrief access.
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
              label="Full name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              placeholder="Ananya Rao"
              error={errors.name}
              autoComplete="name"
              autoFocus
            />

            <Input
              label="Unique username handle"
              name="username"
              type="text"
              value={formData.username}
              onChange={handleChange}
              placeholder="ananya_rao"
              hint="Lowercase letters, numbers, underscores (3–30 chars)"
              error={errors.username}
              autoComplete="username"
            />

            <Input
              label="Email address"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="ananya@company.com"
              error={errors.email}
              autoComplete="email"
            />

            <Input
              label="Password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Minimum 8 characters"
              error={errors.password}
              autoComplete="new-password"
            />

            <Input
              label="Confirm password"
              name="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="Re-enter password"
              error={errors.confirmPassword}
              autoComplete="new-password"
            />

            <Button type="submit" isLoading={isLoading} fullWidth size="lg" className="mt-2">
              <span>Create account</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </form>

          <p className="mt-6 text-center text-[13px] text-[var(--ink-muted)]">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-medium text-[var(--ink-primary)] underline underline-offset-4 hover:text-[var(--ink-muted)]"
            >
              Sign in
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
};

export default Register;
