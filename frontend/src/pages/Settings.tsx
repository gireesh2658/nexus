import { useState, useEffect } from 'react';
import { User, Shield, Bell, Palette, Sliders, Check } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useThemeStore, type ReducedMotionPreference } from '../store/themeStore';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Switch } from '../components/ui/Switch';
import { Badge } from '../components/ui/Badge';
import toast from 'react-hot-toast';
import api from '../services/api';

interface NotificationPrefs {
  chatSounds: boolean;
  focusAlerts: boolean;
  meetingReminders: boolean;
}

interface AppearancePrefs {
  compactDensity: boolean;
  gridFit: 'cover' | 'contain';
  vignetteEffect: boolean;
}

const AVATAR_SWATCHES = [
  { label: 'Obsidian', hex: '#1D2325' },
  { label: 'Steel', hex: '#2B3235' },
  { label: 'Slate', hex: '#4A5356' },
  { label: 'Optical Cobalt', hex: '#08598F' },
  { label: 'Forest', hex: '#056536' },
  { label: 'Ochre', hex: '#785310' },
  { label: 'Crimson', hex: '#A3212D' },
];

const Settings = () => {
  const { user, updateUser } = useAuthStore();
  const { theme, setTheme, reducedMotion, setReducedMotion, shortcutsEnabled, setShortcutsEnabled } = useThemeStore();

  const [name, setName] = useState(user?.name || '');
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'ai' | 'notifications' | 'appearance'>('profile');

  const [emotionOptIn, setEmotionOptIn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nexus_emotion_opt_in') === 'true';
    } catch {
      return false;
    }
  });

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => {
    try {
      const saved = localStorage.getItem('nexus_notification_prefs');
      return saved ? JSON.parse(saved) : { chatSounds: true, focusAlerts: true, meetingReminders: true };
    } catch {
      return { chatSounds: true, focusAlerts: true, meetingReminders: true };
    }
  });

  const [appPrefs, setAppPrefs] = useState<AppearancePrefs>(() => {
    try {
      const saved = localStorage.getItem('nexus_appearance_prefs');
      return saved ? JSON.parse(saved) : { compactDensity: false, gridFit: 'cover', vignetteEffect: false };
    } catch {
      return { compactDensity: false, gridFit: 'cover', vignetteEffect: false };
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('nexus_notification_prefs', JSON.stringify(notifPrefs));
    } catch {
      // ignore
    }
  }, [notifPrefs]);

  useEffect(() => {
    try {
      localStorage.setItem('nexus_appearance_prefs', JSON.stringify(appPrefs));
    } catch {
      // ignore
    }
  }, [appPrefs]);

  const handleSaveProfile = async () => {
    if (!name.trim()) return toast.error('Display name cannot be empty');
    try {
      setIsSaving(true);
      const { data } = await api.put('/auth/profile', { name: name.trim() });
      updateUser(data.user);
      toast.success('Profile updated');
    } catch {
      toast.error('Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: 'profile' as const, label: 'Profile', icon: User },
    { id: 'security' as const, label: 'Security', icon: Shield },
    { id: 'ai' as const, label: 'AI & Telemetry', icon: Sliders },
    { id: 'notifications' as const, label: 'Notifications', icon: Bell },
    { id: 'appearance' as const, label: 'Appearance & A11y', icon: Palette },
  ];

  return (
    <div className="w-full flex flex-col gap-6">
      <header className="pb-6 border-b border-[var(--border-hairline)]">
        <p className="text-[12px] font-mono uppercase tracking-[0.05em] text-[var(--ink-muted)] mb-1">
          Account &amp; workspace configuration
        </p>
        <h1 className="text-[clamp(1.5rem,1.3vw+1rem,2rem)] font-semibold tracking-[-0.025em]">
          Settings
        </h1>
      </header>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Settings sections">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] px-4 rounded-sm text-[13px] font-medium whitespace-nowrap border inline-flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent'
                  : 'bg-[var(--surface-1)] text-[var(--ink-primary)] border-[var(--border-control)] hover:bg-[var(--surface-2)]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'profile' && (
        <section className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] max-w-2xl flex flex-col gap-6">
          <h2 className="text-[18px] font-semibold">Profile information</h2>

          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-sm border border-[var(--border-control)] flex items-center justify-center text-[20px] font-semibold text-[#F7FAFC] shrink-0"
              style={{ backgroundColor: user?.avatarColor || '#08598F' }}
            >
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-semibold text-[var(--ink-primary)] truncate">{user?.name}</div>
              <div className="text-[12px] font-mono text-[var(--ink-muted)] truncate">
                @{user?.username} · {user?.role}
              </div>
            </div>
          </div>

          <div>
            <span className="text-[13px] font-medium text-[var(--ink-muted)] block mb-2">Badge marker swatch</span>
            <div className="flex gap-2 flex-wrap">
              {AVATAR_SWATCHES.map((swatch) => {
                const selected = user?.avatarColor === swatch.hex;
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Select ${swatch.label} avatar swatch`}
                    aria-pressed={selected}
                    onClick={async () => {
                      try {
                        const { data } = await api.patch('/auth/profile', { avatarColor: swatch.hex });
                        updateUser(data.user);
                        toast.success('Avatar swatch updated');
                      } catch {
                        toast.error('Failed to update avatar swatch');
                      }
                    }}
                    className={`w-11 h-11 rounded-sm border-2 flex items-center justify-center cursor-pointer transition-transform ${
                      selected ? 'border-[var(--accent-live)]' : 'border-[var(--border-control)]'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {selected && <Check className="w-4 h-4 text-[#F7FAFC]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <Input
              label="Display name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your display name"
            />
            <Input label="Email address" value={user?.email || ''} disabled />
            <Input label="Username handle" value={`@${user?.username || ''}`} disabled />
          </div>

          <div>
            <Button onClick={() => void handleSaveProfile()} isLoading={isSaving}>
              Save profile changes
            </Button>
          </div>
        </section>
      )}

      {activeTab === 'security' && (
        <section className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] max-w-2xl flex flex-col gap-4">
          <h2 className="text-[18px] font-semibold">Session security</h2>
          <p className="text-[14px] text-[var(--ink-muted)]">
            Access tokens expire every 15 minutes (`typ: access`) and refresh via HttpOnly rotating cookies.
          </p>
          <div className="rounded-sm border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] bg-[var(--surface-2)] px-4">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-[14px] font-medium">Authentication session</div>
                <div className="text-[12px] text-[var(--ink-muted)]">Refresh rotation with reuse detection</div>
              </div>
              <Badge tone="success">Active</Badge>
            </div>
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-[14px] font-medium">Assigned workspace role</div>
                <div className="text-[12px] text-[var(--ink-muted)]">Server-enforced invite authorization</div>
              </div>
              <Badge tone="neutral">{user?.role || 'member'}</Badge>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'ai' && (
        <section className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] max-w-2xl flex flex-col gap-4">
          <h2 className="text-[18px] font-semibold">AI &amp; Telemetry defaults</h2>
          <p className="text-[14px] text-[var(--ink-muted)]">
            Default settings applied when entering the pre-flight lobby. Every session still prompts explicitly before joining.
          </p>

          <div className="rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] px-4">
            <Switch
              checked={user?.aiPreferences?.focusDetection ?? true}
              onChange={async (val) => {
                try {
                  const { data } = await api.patch('/auth/profile', {
                    aiPreferences: { ...user?.aiPreferences, focusDetection: val },
                  });
                  updateUser(data.user);
                  toast.success(val ? 'Focus telemetry default enabled' : 'Focus telemetry default disabled');
                } catch {
                  toast.error('Failed to update preference');
                }
              }}
              label="On-device focus estimation"
              description="Runs FaceMesh gaze hysteresis locally; streams 2s numeric estimate bands only with consent."
            />

            <Switch
              checked={user?.aiPreferences?.transcription ?? true}
              onChange={async (val) => {
                try {
                  const { data } = await api.patch('/auth/profile', {
                    aiPreferences: { ...user?.aiPreferences, transcription: val },
                  });
                  updateUser(data.user);
                  toast.success(val ? 'Transcription default enabled' : 'Transcription default disabled');
                } catch {
                  toast.error('Failed to update preference');
                }
              }}
              label="Server speech captions & Gemini debrief"
              description="Streams room audio through Analysis API Faster-Whisper and generates summary after meeting end."
            />

            <Switch
              checked={emotionOptIn}
              onChange={(val) => {
                setEmotionOptIn(val);
                try {
                  localStorage.setItem('nexus_emotion_opt_in', val ? 'true' : 'false');
                } catch {
                  // ignore
                }
                toast.success(val ? 'Expression label enabled' : 'Expression label disabled');
              }}
              label="Optional client expression readout"
              description="Lazy-loads face expression weights strictly inside your browser tab (off by default)."
            />
          </div>
        </section>
      )}

      {activeTab === 'notifications' && (
        <section className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] max-w-2xl flex flex-col gap-4">
          <h2 className="text-[18px] font-semibold">Notifications (browser local)</h2>
          <div className="rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] px-4">
            <Switch
              checked={notifPrefs.chatSounds}
              onChange={(v) => setNotifPrefs((p) => ({ ...p, chatSounds: v }))}
              label="Chat notification sounds"
              description="Play a subtle chime when a room chat message arrives."
            />
            <Switch
              checked={notifPrefs.focusAlerts}
              onChange={(v) => setNotifPrefs((p) => ({ ...p, focusAlerts: v }))}
              label="Sustained away notice"
              description="Display a non-blocking alert when sustained look-away exceeds 2500ms."
            />
            <Switch
              checked={notifPrefs.meetingReminders}
              onChange={(v) => setNotifPrefs((p) => ({ ...p, meetingReminders: v }))}
              label="Upcoming schedule alerts"
              description="Highlight sessions starting within 30 minutes on the Overview deck."
            />
          </div>
        </section>
      )}

      {activeTab === 'appearance' && (
        <section className="p-6 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] max-w-2xl flex flex-col gap-5">
          <h2 className="text-[18px] font-semibold">Theme, motion &amp; accessibility</h2>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-[var(--ink-muted)]">Color theme</span>
            <div className="grid grid-cols-2 gap-2.5 max-w-xs">
              {(['dark', 'light'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={theme === mode}
                  onClick={() => setTheme(mode)}
                  className={`min-h-[44px] px-4 rounded-sm border text-[13px] font-medium capitalize transition-colors cursor-pointer ${
                    theme === mode
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent'
                      : 'bg-[var(--surface-2)] text-[var(--ink-primary)] border-[var(--border-control)]'
                  }`}
                >
                  {mode} theme
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-[var(--ink-muted)]">Motion preference</span>
            <div className="grid grid-cols-3 gap-2 max-w-md">
              {(['system', 'on', 'off'] as ReducedMotionPreference[]).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  aria-pressed={reducedMotion === pref}
                  onClick={() => setReducedMotion(pref)}
                  className={`min-h-[44px] px-3 rounded-sm border text-[13px] font-medium transition-colors cursor-pointer ${
                    reducedMotion === pref
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent'
                      : 'bg-[var(--surface-2)] text-[var(--ink-primary)] border-[var(--border-control)]'
                  }`}
                >
                  {pref === 'system' ? 'Follow OS' : pref === 'on' ? 'Reduced' : 'Standard'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-[var(--ink-muted)]">Room video tile crop</span>
            <div className="grid grid-cols-2 gap-2.5 max-w-xs">
              {(['cover', 'contain'] as const).map((fit) => (
                <button
                  key={fit}
                  type="button"
                  aria-pressed={appPrefs.gridFit === fit}
                  onClick={() => setAppPrefs((p) => ({ ...p, gridFit: fit }))}
                  className={`min-h-[44px] px-4 rounded-sm border text-[13px] font-medium capitalize cursor-pointer ${
                    appPrefs.gridFit === fit
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent'
                      : 'bg-[var(--surface-2)] text-[var(--ink-primary)] border-[var(--border-control)]'
                  }`}
                >
                  {fit}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] px-4">
            <Switch
              checked={shortcutsEnabled}
              onChange={setShortcutsEnabled}
              label="Single-key room shortcuts (M, V, C, W)"
              description="Disabled while typing in inputs; turn off for WCAG 2.1.4 speech-input safety."
            />
            <Switch
              checked={appPrefs.compactDensity}
              onChange={(v) => setAppPrefs((p) => ({ ...p, compactDensity: v }))}
              label="Compact workspace padding"
              description="Reduces outer page padding across Overview, Meetings, and Analytics."
            />
          </div>
        </section>
      )}
    </div>
  );
};

export default Settings;
