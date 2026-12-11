import { create } from 'zustand';

export type ThemeMode = 'dark' | 'light';
export type ReducedMotionPreference = 'system' | 'on' | 'off';

interface ThemeState {
  theme: ThemeMode;
  reducedMotion: ReducedMotionPreference;
  shortcutsEnabled: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setReducedMotion: (pref: ReducedMotionPreference) => void;
  setShortcutsEnabled: (enabled: boolean) => void;
  isMotionReduced: () => boolean;
}

const getInitialTheme = (): ThemeMode => {
  try {
    const saved = localStorage.getItem('nexus_theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
};

const getInitialReducedMotion = (): ReducedMotionPreference => {
  try {
    const saved = localStorage.getItem('nexus_reduced_motion');
    if (saved === 'system' || saved === 'on' || saved === 'off') return saved;
  } catch {
    // ignore
  }
  return 'system';
};

const getInitialShortcuts = (): boolean => {
  try {
    const saved = localStorage.getItem('nexus_shortcuts_enabled');
    return saved === null ? true : saved === 'true';
  } catch {
    return true;
  }
};

export const applyThemeAttributes = (theme: ThemeMode, reducedMotion: ReducedMotionPreference) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  const sysReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isReduced = reducedMotion === 'on' || (reducedMotion === 'system' && sysReduced);
  root.setAttribute('data-reduced-motion', isReduced ? 'true' : 'false');
};

export const useThemeStore = create<ThemeState>((set, get) => {
  const initialTheme = getInitialTheme();
  const initialReduced = getInitialReducedMotion();
  applyThemeAttributes(initialTheme, initialReduced);

  return {
    theme: initialTheme,
    reducedMotion: initialReduced,
    shortcutsEnabled: getInitialShortcuts(),

    setTheme: (theme) => {
      try { localStorage.setItem('nexus_theme', theme); } catch { /* ignore */ }
      applyThemeAttributes(theme, get().reducedMotion);
      set({ theme });
    },

    toggleTheme: () => {
      const next = get().theme === 'dark' ? 'light' : 'dark';
      get().setTheme(next);
    },

    setReducedMotion: (reducedMotion) => {
      try { localStorage.setItem('nexus_reduced_motion', reducedMotion); } catch { /* ignore */ }
      applyThemeAttributes(get().theme, reducedMotion);
      set({ reducedMotion });
    },

    setShortcutsEnabled: (shortcutsEnabled) => {
      try { localStorage.setItem('nexus_shortcuts_enabled', String(shortcutsEnabled)); } catch { /* ignore */ }
      set({ shortcutsEnabled });
    },

    isMotionReduced: () => {
      const pref = get().reducedMotion;
      if (pref === 'on') return true;
      if (pref === 'off') return false;
      return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    },
  };
});
