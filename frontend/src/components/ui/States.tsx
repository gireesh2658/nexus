import React from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from './Button';

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-sm bg-[var(--surface-2)] border border-[var(--border-hairline)] animate-pulse ${className}`}
  />
);

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="surface-panel p-8 flex flex-col items-start gap-3">
    <h3 className="text-[16px] font-semibold text-[var(--ink-primary)]">{title}</h3>
    <p className="text-[14px] text-[var(--ink-muted)] max-w-[54ch]">{description}</p>
    {actionLabel && onAction && (
      <Button variant="secondary" onClick={onAction} className="mt-2">
        {actionLabel}
      </Button>
    )}
  </div>
);

interface ErrorBannerProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  title,
  message,
  onRetry,
  retryLabel = 'Retry request',
}) => (
  <div
    role="alert"
    className="p-4 rounded-md bg-[var(--surface-1)] border border-[var(--status-danger)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
  >
    <div className="flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-[var(--status-danger)] shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <div className="text-[14px] font-semibold text-[var(--ink-primary)]">{title}</div>
        <div className="text-[13px] text-[var(--ink-muted)] mt-0.5">{message}</div>
      </div>
    </div>
    {onRetry && (
      <Button variant="secondary" onClick={onRetry} className="shrink-0">
        <RefreshCw className="w-4 h-4" aria-hidden="true" />
        {retryLabel}
      </Button>
    )}
  </div>
);

interface PermissionDeniedCardProps {
  deviceLabel: string;
  onRetry: () => void;
}

export const PermissionDeniedCard: React.FC<PermissionDeniedCardProps> = ({
  deviceLabel,
  onRetry,
}) => (
  <div className="p-5 rounded-md bg-[var(--surface-1)] border border-[var(--border-control)] flex flex-col gap-3 text-left">
    <div className="flex items-center gap-2.5 text-[var(--ink-primary)] font-semibold text-[14px]">
      <ShieldAlert className="w-4 h-4 text-[var(--status-warning)] shrink-0" aria-hidden="true" />
      <span>{deviceLabel} access blocked</span>
    </div>
    <p className="text-[13px] text-[var(--ink-muted)] leading-relaxed">
      Allow camera and microphone access in your browser site settings (lock icon in the address bar), then re-test hardware below. You can still enter the room with devices muted.
    </p>
    <div>
      <Button variant="secondary" onClick={onRetry}>
        Re-test camera and mic
      </Button>
    </div>
  </div>
);
