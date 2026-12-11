import React from 'react';

interface OpticalTelemetryPosterProps {
  theme: 'light' | 'dark';
  modeLabel?: string;
}

/**
 * Exact 2D vector poster matching the Optical Machined Gimbal first frame.
 * Used as instant pre-hydration placeholder, reduced-motion mode, Save-Data fallback, and WebGL failure fallback.
 */
export const OpticalTelemetryPoster: React.FC<OpticalTelemetryPosterProps> = ({
  theme,
  modeLabel = 'Static calibrated poster',
}) => {
  const isDark = theme === 'dark';
  const ringOuter = isDark ? '#697479' : '#3C4448';
  const ringMid = isDark ? '#3B4449' : '#858E93';
  const plateFill = isDark ? '#181E21' : '#D5DCE0';
  const plateEdge = isDark ? '#586266' : '#525B60';
  const tickStroke = isDark ? '#8C969A' : '#4A5356';
  const accent = isDark ? '#30B3E3' : '#08598F';

  const ticks = Array.from({ length: 12 }, (_, idx) => {
    const angle = (idx * 30 * Math.PI) / 180;
    const r1 = 136;
    const r2 = idx % 3 === 0 ? 150 : 144;
    return {
      x1: 200 + Math.cos(angle) * r1,
      y1: 200 + Math.sin(angle) * r1,
      x2: 200 + Math.cos(angle) * r2,
      y2: 200 + Math.sin(angle) * r2,
      major: idx % 3 === 0,
    };
  });

  const blades = Array.from({ length: 6 }, (_, idx) => idx * 60);

  return (
    <div
      className="relative w-full h-full flex items-center justify-center select-none"
      aria-label={`Nexus optical calibration rig (${modeLabel})`}
    >
      <svg
        viewBox="0 0 400 400"
        className="w-full h-full max-w-[380px] max-h-[380px]"
        role="img"
        aria-label="Machined optical aperture instrument diagram"
      >
        <defs>
          <linearGradient id={`chassis-${theme}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isDark ? '#2B3337' : '#EDF2F4'} />
            <stop offset="100%" stopColor={isDark ? '#171D20' : '#CBD3D7'} />
          </linearGradient>
        </defs>

        {/* Outer square machined collar frame */}
        <rect
          x="36"
          y="36"
          width="328"
          height="328"
          rx="10"
          fill={`url(#chassis-${theme})`}
          stroke={ringOuter}
          strokeWidth="1.5"
        />

        {/* Corner fastener indices */}
        {[
          [54, 54],
          [346, 54],
          [54, 346],
          [346, 346],
        ].map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r="3"
            fill="none"
            stroke={tickStroke}
            strokeWidth="1.25"
          />
        ))}

        {/* 12 bezel radial calibration marks */}
        {ticks.map((t, idx) => (
          <line
            key={idx}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.major ? accent : tickStroke}
            strokeWidth={t.major ? '2.25' : '1.25'}
            strokeLinecap="square"
          />
        ))}

        {/* Outer stepped anodized ring */}
        <circle cx="200" cy="200" r="126" fill={plateFill} stroke={ringOuter} strokeWidth="2.25" />
        <circle cx="200" cy="200" r="108" fill="none" stroke={ringMid} strokeWidth="1.25" />

        {/* 6 interlocked aperture diaphragm blades */}
        <g transform="translate(200 200)">
          {blades.map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <path
                d="M -20 -94 L 58 -76 L 44 -26 L -34 -44 Z"
                fill={isDark ? '#21292C' : '#BDC6CA'}
                stroke={plateEdge}
                strokeWidth="1.35"
                strokeLinejoin="miter"
              />
            </g>
          ))}
        </g>

        {/* Center smoked-quartz aperture ring */}
        <circle cx="200" cy="200" r="34" fill={isDark ? '#0D1214' : '#DFE4E6'} stroke={ringOuter} strokeWidth="2" />
        <circle cx="200" cy="200" r="16" fill="none" stroke={tickStroke} strokeWidth="1.25" />

        {/* Top-right single optical calibration notch matching NexusMark */}
        <rect x="278" y="88" width="12" height="12" rx="1.5" fill={accent} />
      </svg>
    </div>
  );
};
