import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Switch, Checkbox } from '../components/ui/Switch';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Skeleton, EmptyState, ErrorBanner, PermissionDeniedCard } from '../components/ui/States';
import {
  NexusMark,
  IconMic,
  IconMicOff,
  IconCamera,
  IconCameraOff,
  IconCaptions,
  IconLeave,
  IconEndCall,
  IconScreenShare,
  IconWhiteboard,
  IconChat,
  IconMore,
  IconAttention,
} from '../components/icons/NexusIcons';
import { useThemeStore } from '../store/themeStore';

interface TokenAuditRow {
  token: string;
  oklch: string;
  hex: string;
  surface: string;
  wcag: string;
  apca: string;
}

const CONTRAST_AUDIT_ROWS: TokenAuditRow[] = [
  { token: '--ink-primary (light)', oklch: '0.160 0.008 225', hex: '#0A0E10', surface: '#F7FAFC (n50)', wcag: '18.50:1', apca: '102.4' },
  { token: '--ink-muted (light)', oklch: '0.435 0.012 225', hex: '#4A5356', surface: '#EEF2F4 (n100)', wcag: '7.00:1', apca: '79.2' },
  { token: '--ink-primary (dark)', oklch: '0.984 0.004 225', hex: '#F7FAFC', surface: '#0A0E10 (n950)', wcag: '18.50:1', apca: '104.0' },
  { token: '--ink-muted (dark)', oklch: '0.855 0.008 225', hex: '#CAD1D3', surface: '#1D2325 (n800)', wcag: '10.29:1', apca: '75.5' },
  { token: '--border-control (both)', oklch: '0.580 0.012 225', hex: '#737C80', surface: '#EEF2F4 / #121719', wcag: '3.79 / 4.24', apca: 'UI >=3:1' },
  { token: '--accent-live (light)', oklch: '0.450 0.112 246', hex: '#08598F', surface: '#EEF2F4 (n100)', wcag: '6.57:1', apca: '77.1' },
  { token: '--status-success (light)', oklch: '0.445 0.110 154', hex: '#056536', surface: '#EEF2F4 (n100)', wcag: '6.38:1', apca: '76.3' },
  { token: '--status-warning (light)', oklch: '0.470 0.092 76', hex: '#785310', surface: '#EEF2F4 (n100)', wcag: '6.13:1', apca: '75.5' },
  { token: '--status-danger (light)', oklch: '0.470 0.165 22', hex: '#A3212D', surface: '#EEF2F4 (n100)', wcag: '6.63:1', apca: '76.3' },
];

const OKLAB_DELTA_ROWS = [
  { pair: 'Accent vs Danger', lightNorm: '0.269', lightProtan: '0.161', lightDeutan: '0.189', darkNorm: '0.279', darkProtan: '0.192', darkDeutan: '0.175' },
  { pair: 'Accent vs Warning', lightNorm: '0.213', lightProtan: '0.186', lightDeutan: '0.208', darkNorm: '0.240', darkProtan: '0.197', darkDeutan: '0.236' },
  { pair: 'Accent vs Success', lightNorm: '0.156', lightProtan: '0.151', lightDeutan: '0.152', darkNorm: '0.143', darkProtan: '0.140', darkDeutan: '0.146' },
];

const SPECIMEN_CANDIDATES = [
  {
    name: 'Instrument Sans (Primary Selected)',
    family: "'Instrument Sans', sans-serif",
    license: 'SIL OFL',
    note: 'Open apertures and balanced stroke weight keep 12px and 14px telemetry labels crisp on dark & light panels.',
  },
  {
    name: 'Hanken Grotesk (Candidate)',
    family: "'Hanken Grotesk', sans-serif",
    license: 'SIL OFL',
    note: 'Slightly rounder geometric counters tighten slightly at 12px uppercase metadata tags.',
  },
  {
    name: 'Geist (Candidate)',
    family: "'Geist', sans-serif",
    license: 'SIL OFL',
    note: 'Clean tabular metrics, less sculptural personality for an acoustic optical hardware brand.',
  },
  {
    name: 'JetBrains Mono (Telemetry & Timers)',
    family: "'JetBrains Mono', monospace",
    license: 'SIL OFL',
    note: 'Strict tabular numerals for countdowns, codes, and micro-telemetry constants.',
  },
];

/**
 * Dev-only Design System & Typography Specimen inspector (/design-system).
 */
const DesignSystem: React.FC = () => {
  const { theme, toggleTheme, reducedMotion, setReducedMotion } = useThemeStore();
  const [sampleSwitch, setSampleSwitch] = useState(true);
  const [sampleCheck, setSampleCheck] = useState(true);
  const [inputVal, setInputVal] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  // Dynamically load comparison candidate faces ONLY inside dev-only /design-system
  useEffect(() => {
    const id = 'nexus-ds-specimen-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Geist:wght@400..600&family=Hanken+Grotesk:wght@400..600&display=swap';
    document.head.appendChild(link);
  }, []);

  return (
    <main className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] p-6 sm:p-10">
      <div className="max-w-[1200px] mx-auto flex flex-col gap-12">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-3">
            <NexusMark className="w-7 h-7" />
            <div>
              <h1 className="text-[24px] font-semibold tracking-[-0.025em]">
                Nexus Design System (Dev Specimen)
              </h1>
              <p className="text-[13px] font-mono text-[var(--ink-muted)]">
                Single source OKLCH tokens · Theme: {theme}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>Toggle {theme === 'dark' ? 'Light' : 'Dark'} Theme</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => setReducedMotion(reducedMotion === 'on' ? 'system' : 'on')}
            >
              Motion: {reducedMotion}
            </Button>
          </div>
        </header>

        {/* Typography Specimen at 12px & 14px */}
        <section aria-labelledby="ds-type-heading" className="flex flex-col gap-4">
          <h2 id="ds-type-heading" className="text-[18px] font-semibold">
            1. Typography Evaluation Specimen (12px &amp; 14px)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SPECIMEN_CANDIDATES.map((cand) => (
              <div
                key={cand.name}
                className="p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-3"
                style={{ fontFamily: cand.family }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-[var(--ink-primary)]">{cand.name}</span>
                  <Badge>{cand.license}</Badge>
                </div>
                <div className="p-3 rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] flex flex-col gap-2">
                  <p className="text-[14px] text-[var(--ink-primary)]">
                    14px UI · Grant telemetry consent before streaming LiveKit audio scores (Il1 O0 24:08).
                  </p>
                  <p className="text-[12px] text-[var(--ink-muted)] tabular-nums">
                    12px Meta · Attentive · Estimate · HYST 2500ms · ROOM-48K9 · Ananya Rao
                  </p>
                </div>
                <p className="text-[12px] text-[var(--ink-muted)]" style={{ fontFamily: 'var(--font-sans)' }}>
                  {cand.note}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Verified Contrast & Color-Difference Tables */}
        <section aria-labelledby="ds-color-heading" className="flex flex-col gap-4">
          <h2 id="ds-color-heading" className="text-[18px] font-semibold">
            2. Verified OKLCH Contrast (WCAG + APCA) &amp; CVD OKLab DeltaE
          </h2>
          <div className="overflow-x-auto rounded-md border border-[var(--border-hairline)] bg-[var(--surface-1)]">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[12px] font-mono text-[var(--ink-muted)]">
                  <th className="p-3">Token</th>
                  <th className="p-3">OKLCH</th>
                  <th className="p-3">Computed Hex</th>
                  <th className="p-3">Tested Background</th>
                  <th className="p-3">WCAG</th>
                  <th className="p-3">APCA |Lc|</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono text-[12px] tabular-nums">
                {CONTRAST_AUDIT_ROWS.map((row) => (
                  <tr key={row.token}>
                    <td className="p-3 text-[var(--ink-primary)]">{row.token}</td>
                    <td className="p-3 text-[var(--ink-muted)]">{row.oklch}</td>
                    <td className="p-3 text-[var(--ink-primary)] flex items-center gap-2">
                      <span
                        className="inline-block w-3.5 h-3.5 rounded-xs border border-[var(--border-control)]"
                        style={{ backgroundColor: row.hex }}
                      />
                      {row.hex}
                    </td>
                    <td className="p-3 text-[var(--ink-muted)]">{row.surface}</td>
                    <td className="p-3 text-[var(--ink-primary)]">{row.wcag}</td>
                    <td className="p-3 text-[var(--ink-primary)]">{row.apca}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-md border border-[var(--border-hairline)] bg-[var(--surface-1)]">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[12px] font-mono text-[var(--ink-muted)]">
                  <th className="p-3">Pair (Requirement: OKLab dE &gt;= 0.10)</th>
                  <th className="p-3">Light Normal</th>
                  <th className="p-3">Light Protan</th>
                  <th className="p-3">Light Deutan</th>
                  <th className="p-3">Dark Normal</th>
                  <th className="p-3">Dark Protan</th>
                  <th className="p-3">Dark Deutan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono text-[12px] tabular-nums">
                {OKLAB_DELTA_ROWS.map((r) => (
                  <tr key={r.pair}>
                    <td className="p-3 text-[var(--ink-primary)]">{r.pair}</td>
                    <td className="p-3">{r.lightNorm}</td>
                    <td className="p-3">{r.lightProtan}</td>
                    <td className="p-3">{r.lightDeutan}</td>
                    <td className="p-3">{r.darkNorm}</td>
                    <td className="p-3">{r.darkProtan}</td>
                    <td className="p-3">{r.darkDeutan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Primitives & All Interactive States */}
        <section aria-labelledby="ds-primitives-heading" className="flex flex-col gap-6">
          <h2 id="ds-primitives-heading" className="text-[18px] font-semibold">
            3. UI Primitives, Redrawn Dock Icons &amp; States
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-4">
              <h3 className="text-[14px] font-semibold">Buttons (Ink-Filled Primary, 4px Machined Radius)</h3>
              <div className="flex flex-wrap gap-3">
                <Button variant="primary">Primary Ink CTA</Button>
                <Button variant="secondary">Secondary Border</Button>
                <Button variant="danger">Destructive Action</Button>
                <Button variant="ghost">Ghost Action</Button>
                <Button variant="primary" isLoading>
                  Loading
                </Button>
                <Button variant="secondary" disabled>
                  Disabled
                </Button>
                <Button variant="secondary" onClick={() => setModalOpen(true)}>
                  Open Focus-Restoring Modal
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <Badge tone="live">Live State Marker</Badge>
                <Badge tone="success">Attentive Band</Badge>
                <Badge tone="warning">Drifting Band</Badge>
                <Badge tone="danger">Away Band</Badge>
                <Badge tone="neutral">Telemetry Paused</Badge>
              </div>
            </div>

            <div className="p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-4">
              <h3 className="text-[14px] font-semibold">Controls &amp; Inputs (--border-control &gt;= 3.7:1)</h3>
              <Input
                label="Room Code"
                placeholder="e.g. ROOM-8492"
                hint="Case-insensitive invite room identifier"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
              />
              <Input
                label="Validation Error State"
                placeholder="Enter username"
                defaultValue="invalid@"
                error="Participant handle must exist in Nexus directory."
              />
              <Switch
                checked={sampleSwitch}
                onChange={setSampleSwitch}
                label="Live Focus Telemetry Switch"
                description="44x44px hit box with mechanical detent."
              />
              <Checkbox
                checked={sampleCheck}
                onChange={setSampleCheck}
                label="Explicit room consent acknowledgment"
              />
            </div>
          </div>

          {/* Redrawn Dock Icons */}
          <div className="p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-hairline)] flex flex-col gap-4">
            <h3 className="text-[14px] font-semibold">Redrawn 24px Chamfered Dock Icons (1.75px stroke)</h3>
            <div className="flex flex-wrap gap-4">
              {[
                { name: 'Mic', Icon: IconMic },
                { name: 'MicOff', Icon: IconMicOff },
                { name: 'Camera', Icon: IconCamera },
                { name: 'CameraOff', Icon: IconCameraOff },
                { name: 'Captions', Icon: IconCaptions },
                { name: 'ScreenShare', Icon: IconScreenShare },
                { name: 'Whiteboard', Icon: IconWhiteboard },
                { name: 'Chat', Icon: IconChat },
                { name: 'Attention', Icon: IconAttention },
                { name: 'More', Icon: IconMore },
                { name: 'Leave', Icon: IconLeave },
                { name: 'EndCall', Icon: IconEndCall },
              ].map(({ name, Icon }) => (
                <div
                  key={name}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] min-w-[76px]"
                >
                  <Icon className="w-5 h-5 text-[var(--ink-primary)]" />
                  <span className="text-[11px] font-mono text-[var(--ink-muted)]">{name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Standard UX States */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-28 w-full" />
            <EmptyState
              title="No sessions scheduled"
              description="Create an invite-only room to verify audio devices and launch live captions."
              actionLabel="New meeting"
              onAction={() => {}}
            />
            <ErrorBanner
              title="Signaling handshake timed out"
              message="Could not reach the room server. Check network status and retry."
              onRetry={() => {}}
            />
            <PermissionDeniedCard deviceLabel="Camera & Microphone" onRetry={() => {}} />
          </div>
        </section>
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Focus Restoration Dialog">
        <p className="text-[14px] text-[var(--ink-muted)] mb-4">
          Closing this modal with Escape or the X control restores keyboard focus to the trigger button.
        </p>
        <Button onClick={() => setModalOpen(false)}>Close and restore focus</Button>
      </Modal>
    </main>
  );
};

export default DesignSystem;
