import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { OpticalTelemetryPoster } from './OpticalTelemetryPoster';
import { DEFAULT_FOCUS_CONFIG } from '../../utils/focusStateMachine';
import { useThemeStore } from '../../store/themeStore';

const OpticalTelemetryCanvas = lazy(() => import('./OpticalTelemetryCanvas'));

class WebGLErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

interface OpticalTelemetryRigProps {
  forcePoster?: boolean;
}

/**
 * Interactive 3D machined optical gimbal with identical static SVG poster fallback.
 * Suspends rendering on offscreen visibility, reduced motion, Save-Data, or WebGL unavailability.
 */
export const OpticalTelemetryRig: React.FC<OpticalTelemetryRigProps> = ({ forcePoster = false }) => {
  const theme = useThemeStore((s) => s.theme);
  const reducedMotionPref = useThemeStore((s) => s.reducedMotion);
  const containerRef = useRef<HTMLDivElement>(null);
  const targetTiltRef = useRef({ rx: 0, ry: 0 });
  const invalidateRef = useRef<() => void>(() => {});

  const [inView, setInView] = useState(true);
  const [webglReady, setWebglReady] = useState(false);

  const sysReduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const reducedMotion =
    reducedMotionPref === 'on' || (reducedMotionPref === 'system' && sysReduced);

  const saveData =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

  const webglSupported = (() => {
    if (typeof document === 'undefined') return false;
    try {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      return false;
    }
  })();

  const shouldRender3D = !forcePoster && !reducedMotion && !saveData && inView && webglSupported;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.1,
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!shouldRender3D || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    // Bounded mechanical tilt +-8 deg (~0.14 rad)
    targetTiltRef.current = {
      rx: -ny * 0.14,
      ry: nx * 0.14,
    };
    invalidateRef.current();
  };

  const handlePointerLeave = () => {
    targetTiltRef.current = { rx: 0, ry: 0 };
    invalidateRef.current();
  };

  const poster = (
    <OpticalTelemetryPoster
      theme={theme}
      modeLabel={forcePoster ? 'Poster baseline' : reducedMotion ? 'Reduced-motion poster' : 'WebGL loading poster'}
    />
  );

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full aspect-square max-w-[440px] mx-auto rounded-lg bg-[var(--surface-1)] border border-[var(--border-hairline)] shadow-matte overflow-hidden flex flex-col justify-between p-4"
    >
      {/* Instrument header telemetry bar derived strictly from verified code constants */}
      <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-muted)] tabular-nums z-10 pointer-events-none">
        <span className="flex items-center gap-2">
          <span
            className="inline-block w-2 h-2 rounded-xs"
            style={{ backgroundColor: shouldRender3D && webglReady ? 'var(--accent-live)' : 'var(--ink-muted)' }}
          />
          {shouldRender3D && webglReady ? 'OPTICAL RIG · LIVE 3D' : 'OPTICAL RIG · SVG POSTER'}
        </span>
        <span>HYST {DEFAULT_FOCUS_CONFIG.awayGracePeriodMs}ms</span>
      </div>

      {/* Reserved 1:1 stage — zero CLS */}
      <div className="relative flex-1 w-full my-2">
        {(!shouldRender3D || !webglReady) && (
          <div className="absolute inset-0">{poster}</div>
        )}
        {shouldRender3D && (
          <WebGLErrorBoundary fallback={poster}>
            <Suspense fallback={null}>
              <div className={`w-full h-full transition-opacity duration-[240ms] ${webglReady ? 'opacity-100' : 'opacity-0'}`}>
                <OpticalTelemetryCanvas
                  theme={theme}
                  targetTiltRef={targetTiltRef}
                  reducedMotion={reducedMotion}
                  registerInvalidate={(fn) => {
                    invalidateRef.current = fn;
                  }}
                  onCanvasReady={() => setWebglReady(true)}
                />
              </div>
            </Suspense>
          </WebGLErrorBoundary>
        )}
      </div>

      {/* Calibrated footer parameters */}
      <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-muted)] tabular-nums pt-2 border-t border-[var(--border-hairline)] z-10 pointer-events-none">
        <span>REC {DEFAULT_FOCUS_CONFIG.recoveryWindowMs}ms · EMA {DEFAULT_FOCUS_CONFIG.emaAlpha}</span>
        <span>RMS 2.5x FLOOR</span>
      </div>
    </div>
  );
};
