import React, { useId, type InputHTMLAttributes } from 'react';
import { AlertCircle } from 'lucide-react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', label, error, hint, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-[13px] font-medium text-[var(--ink-muted)]">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            id={inputId}
            ref={ref}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : hint ? hintId : undefined}
            className={`w-full min-h-[44px] bg-[var(--surface-1)] border rounded-sm px-3.5 py-2.5 text-[var(--ink-primary)] text-[15px] placeholder:text-[var(--ink-placeholder)] transition-[border-color,background-color] duration-[160ms]
              ${error
                ? 'border-[var(--status-danger)]'
                : 'border-[var(--border-control)] hover:border-[var(--ink-muted)]'
              } ${className}`}
            {...props}
          />
          {error && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <AlertCircle className="w-4 h-4 text-[var(--status-danger)]" aria-hidden="true" />
            </div>
          )}
        </div>
        {hint && !error && (
          <span id={hintId} className="text-[12px] text-[var(--ink-muted)]">
            {hint}
          </span>
        )}
        {error && (
          <span id={errorId} role="alert" className="text-[12px] text-[var(--ink-primary)] flex items-center gap-1.5 mt-0.5">
            <span className="inline-block w-2 h-2 rounded-xs bg-[var(--status-danger)] shrink-0" aria-hidden="true" />
            {error}
          </span>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
