import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Sun, Moon } from 'lucide-react';
import { NexusMark } from '../components/icons/NexusIcons';
import { Button } from '../components/ui/Button';
import { OpticalTelemetryRig } from '../components/three/OpticalTelemetryRig';
import { SampleDebriefModal } from '../components/landing/SampleDebriefModal';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/authStore';
import { DEFAULT_FOCUS_CONFIG } from '../utils/focusStateMachine';
import { MOTION_DURATIONS, MOTION_EASINGS } from '../utils/motion';

interface PipelineRow {
  index: string;
  name: string;
  processing: string;
  egress: string;
  retention: string;
}

const VERIFIED_PIPELINES: PipelineRow[] = [
  {
    index: '01',
    name: 'Visual gaze & blink hysteresis',
    processing: `On-device in browser (MediaPipe FaceMesh, ${DEFAULT_FOCUS_CONFIG.awayGracePeriodMs}ms away / ${DEFAULT_FOCUS_CONFIG.recoveryWindowMs}ms recovery).`,
    egress: 'Video frames never leave your device. With consent, 2s numeric scores publish over LiveKit.',
    retention: 'TimescaleDB focus_events keeps consented scores for 90 days (timescale_writer.py).',
  },
  {
    index: '02',
    name: 'Speech captions & Gemini debriefs',
    processing: 'Audio streams via self-hosted LiveKit SFU to Analysis API Egress (Faster-Whisper, 16kHz VAD).',
    egress: 'Recognized transcripts are persisted in Postgres and sent to Google Gemini upon meeting end.',
    retention: 'Stored until room record cleanup; egress halts per user unless participant consent is granted.',
  },
  {
    index: '03',
    name: 'Invite-only room authorization',
    processing: 'Signaling server issues 15-minute access JWTs (typ: access) and LiveKit room grants.',
    egress: 'Participant identity and lock/admit state stay on your deployment database and Redis.',
    retention: 'No automated toxicity classifier runs; hosts lock, mute, admit, or remove manually.',
  },
];

const Landing: React.FC = () => {
  const { theme, toggleTheme, isMotionReduced } = useThemeStore();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [searchParams] = useSearchParams();
  const [isDebriefOpen, setIsDebriefOpen] = useState(false);

  const forcePoster = searchParams.get('poster') === '1';
  const reduced = isMotionReduced();

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <Link to="/" className="inline-flex items-center gap-2 min-h-[44px] pr-1 sm:pr-2 shrink-0">
            <NexusMark className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--ink-primary)]" />
            <span className="text-[15px] sm:text-[16px] font-semibold tracking-[-0.02em]">Nexus</span>
          </Link>

          <nav aria-label="Primary header actions" className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-w-[44px] min-h-[44px] px-2 rounded-sm border border-[var(--border-control)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)] text-[var(--ink-primary)] inline-flex items-center justify-center transition-colors duration-[90ms]"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="min-h-[44px] px-3 sm:px-4 rounded-sm bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-bg-hover)] text-[13px] sm:text-[14px] font-medium inline-flex items-center justify-center whitespace-nowrap transition-colors duration-[90ms]"
              >
                Open workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="min-h-[44px] px-2.5 sm:px-4 rounded-sm border border-[var(--border-control)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)] text-[var(--ink-primary)] text-[13px] sm:text-[14px] font-medium inline-flex items-center justify-center whitespace-nowrap transition-colors duration-[90ms]"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="min-h-[44px] px-2.5 sm:px-4 rounded-sm bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-bg-hover)] text-[13px] sm:text-[14px] font-medium inline-flex items-center justify-center whitespace-nowrap transition-colors duration-[90ms]"
                >
                  Create account
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        {/* Asymmetric 12-col Hero (7 : 5) */}
        <section
          aria-labelledby="hero-heading"
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center"
        >
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: MOTION_DURATIONS.base, ease: MOTION_EASINGS.decel }}
            className="lg:col-span-7 flex flex-col items-start text-left"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xs bg-[var(--surface-1)] border border-[var(--border-hairline)] mb-6">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: 'var(--accent-live)' }}
                aria-hidden="true"
              />
              <span className="text-[12px] font-mono text-[var(--ink-primary)] tracking-[0.02em]">
                LiveKit SFU · Consent-Gated Telemetry
              </span>
            </div>

            <h1
              id="hero-heading"
              className="text-[clamp(2.125rem,3.2vw+1rem,3.5rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-[var(--ink-primary)] max-w-[16ch] mb-6"
            >
              Video meetings with calibrated attention and debriefs.
            </h1>

            <p className="text-[16px] leading-[1.6] text-[var(--ink-muted)] max-w-[58ch] mb-8">
              Invite-only rooms with itemized participant consent before telemetry streams, real-time server speech captions, and structured Gemini summaries after the call ends.
            </p>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="min-h-[48px] px-6 rounded-sm bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-bg-hover)] text-[15px] font-medium inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-[90ms] active:scale-[0.98]"
              >
                <span>{isAuthenticated ? 'Go to workspace' : 'Start workspace'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => setIsDebriefOpen(true)}
              >
                See a sample debrief
              </Button>
            </div>
          </motion.div>

          {/* Interactive Optical Rig + Identical SVG Poster Fallback */}
          <div className="lg:col-span-5">
            <OpticalTelemetryRig forcePoster={forcePoster} />
          </div>
        </section>

        {/* Architecture Specification Ledger (Replaces generic 3-icon-card grids) */}
        <section
          aria-labelledby="architecture-heading"
          className="mt-20 pt-12 border-t border-[var(--border-hairline)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-2">
                As-built data boundary ledger
              </p>
              <h2
                id="architecture-heading"
                className="text-[clamp(1.25rem,0.8vw+1rem,1.625rem)] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
              >
                Where every signal is processed and retained
              </h2>
            </div>
            <p className="text-[13px] font-mono text-[var(--ink-muted)]">
              Verified against client &amp; analysis-api runtime
            </p>
          </div>

          <div className="border-t border-b border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
            {VERIFIED_PIPELINES.map((row) => (
              <div
                key={row.index}
                className="py-6 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start"
              >
                <div className="md:col-span-3 flex items-baseline gap-3">
                  <span className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums">
                    {row.index}
                  </span>
                  <h3 className="text-[15px] font-semibold text-[var(--ink-primary)]">{row.name}</h3>
                </div>
                <div className="md:col-span-3 text-[13px] text-[var(--ink-muted)] leading-relaxed">
                  <span className="block text-[11px] font-mono uppercase tracking-[0.04em] text-[var(--ink-primary)] mb-1">
                    Processing
                  </span>
                  {row.processing}
                </div>
                <div className="md:col-span-3 text-[13px] text-[var(--ink-muted)] leading-relaxed">
                  <span className="block text-[11px] font-mono uppercase tracking-[0.04em] text-[var(--ink-primary)] mb-1">
                    What leaves device
                  </span>
                  {row.egress}
                </div>
                <div className="md:col-span-3 text-[13px] text-[var(--ink-muted)] leading-relaxed">
                  <span className="block text-[11px] font-mono uppercase tracking-[0.04em] text-[var(--ink-primary)] mb-1">
                    Retention
                  </span>
                  {row.retention}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer — dev-only link to /design-system */}
      <footer className="border-t border-[var(--border-hairline)] py-6">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-[12px] font-mono text-[var(--ink-muted)]">
          <span>Nexus · Self-hosted WebRTC &amp; Attention Telemetry</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsDebriefOpen(true)}
              className="hover:text-[var(--ink-primary)] underline underline-offset-4"
            >
              Sample debrief
            </button>
            {import.meta.env.DEV && (
              <Link
                to="/design-system"
                className="hover:text-[var(--ink-primary)] underline underline-offset-4"
              >
                Design system (dev)
              </Link>
            )}
          </div>
        </div>
      </footer>

      <SampleDebriefModal isOpen={isDebriefOpen} onClose={() => setIsDebriefOpen(false)} />
    </div>
  );
};

export default Landing;
