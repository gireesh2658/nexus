import React from 'react';

type BadgeTone = 'neutral' | 'live' | 'success' | 'warning' | 'danger';

interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

const markerStyles: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--ink-muted)]',
  live: 'bg-[var(--accent-live)]',
  success: 'bg-[var(--status-success)]',
  warning: 'bg-[var(--status-warning)]',
  danger: 'bg-[var(--status-danger)]',
};

/**
 * High-contrast status badge:
 * Uses primary ink text for APCA Lc >= 75 in both light and dark modes,
 * pairing text with a solid semantic indicator square.
 */
export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', children, className = '' }) => (
  <span
    className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-xs bg-[var(--surface-2)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--ink-primary)] leading-tight ${className}`}
  >
    <span className={`w-2 h-2 rounded-xs shrink-0 ${markerStyles[tone]}`} aria-hidden="true" />
    <span>{children}</span>
  </span>
);
