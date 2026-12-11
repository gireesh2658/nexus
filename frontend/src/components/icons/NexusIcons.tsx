import React from 'react';

interface IconProps {
  className?: string;
}

/** Machined optical aperture mark — zero blurs, zero gradients */
export const NexusMark: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2.25" y="2.25" width="19.5" height="19.5" rx="3" stroke="currentColor" strokeWidth="1.75" />
    <circle cx="12" cy="12" r="5.5" stroke="currentColor" strokeWidth="1.75" />
    <circle cx="12" cy="12" r="2.25" stroke="currentColor" strokeWidth="1.5" />
    <rect x="16.75" y="5.25" width="2" height="2" rx="0.5" fill="var(--accent-live)" />
  </svg>
);

/** Redrawn dock icons aligned to 4px machined chamfer corner logic (24px grid, 1.75px stroke) */
export const IconMic: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="9" y="2.75" width="6" height="11.5" rx="2.25" stroke="currentColor" strokeWidth="1.75" />
    <path d="M5.5 11.25V12.5A6.5 6.5 0 0 0 18.5 12.5V11.25" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
    <path d="M12 19V21.25M8.75 21.25H15.25" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>
);

export const IconMicOff: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M9 5.5V5A3 3 0 0 1 15 5V10.5M15 14A3 3 0 0 1 9 14V11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
    <path d="M5.5 11.25V12.5A6.5 6.5 0 0 0 16.5 17.15" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
    <path d="M12 19V21.25M8.75 21.25H15.25" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
    <path d="M3.5 3.5L20.5 20.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>
);

export const IconCamera: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2.75" y="5.75" width="13.5" height="12.5" rx="2" stroke="currentColor" strokeWidth="1.75" />
    <path d="M16.25 10.25L21.25 7.5V16.5L16.25 13.75" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="miter" />
  </svg>
);

export const IconCameraOff: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M11.5 5.75H14.25A2 2 0 0 1 16.25 7.75V12M16.25 16.25A2 2 0 0 1 14.25 18.25H4.75A2 2 0 0 1 2.75 16.25V7.75A2 2 0 0 1 4.75 5.75H6.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
    <path d="M16.25 10.25L21.25 7.5V16.5L18.5 15" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="miter" />
    <path d="M3.5 3.5L20.5 20.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>
);

export const IconCaptions: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2.75" y="4.75" width="18.5" height="14.5" rx="2" stroke="currentColor" strokeWidth="1.75" />
    <path d="M10 9.75H7.75V14.25H10M16.25 9.75H14V14.25H16.25" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>
);

export const IconLeave: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M10 4.75H4.75V19.25H10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
    <path d="M9.5 12H20.25M16.25 8L20.5 12L16.25 16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" strokeLinejoin="miter" />
  </svg>
);

export const IconEndCall: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="2" stroke="currentColor" strokeWidth="1.75" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="0.5" fill="currentColor" />
  </svg>
);

export const IconScreenShare: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2.75" y="4.25" width="18.5" height="13.5" rx="2" stroke="currentColor" strokeWidth="1.75" />
    <path d="M8.5 20.5H15.5M12 13.75V8.5M9.25 10.75L12 8L14.75 10.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>
);

export const IconWhiteboard: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2.75" y="3.75" width="18.5" height="14" rx="2" stroke="currentColor" strokeWidth="1.75" />
    <path d="M7.5 12.75L11.25 9L14 11.75L17 8.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
    <path d="M7.5 20.25H16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>
);

export const IconChat: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M3.75 5.25H20.25V16.25H9.25L5 19.75V16.25H3.75V5.25Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="miter" />
    <path d="M7.75 9.5H16.25M7.75 12.75H12.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>
);

export const IconMore: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="4.5" y="10.75" width="2.5" height="2.5" rx="0.5" fill="currentColor" />
    <rect x="10.75" y="10.75" width="2.5" height="2.5" rx="0.5" fill="currentColor" />
    <rect x="17" y="10.75" width="2.5" height="2.5" rx="0.5" fill="currentColor" />
  </svg>
);

export const IconAttention: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3.25" y="4.25" width="17.5" height="15.5" rx="2" stroke="currentColor" strokeWidth="1.75" />
    <path d="M6.5 14L9.75 11.25L12.75 13.25L17.5 8.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>
);
