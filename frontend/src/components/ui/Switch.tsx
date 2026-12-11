import React, { useId } from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  testId?: string;
}

/** Mechanical rocker switch with >=44px touch target & >=3:1 border contrast */
export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  testId,
}) => {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="flex-1 min-w-0">
        <label htmlFor={id} className="block text-[14px] font-medium text-[var(--ink-primary)] cursor-pointer">
          {label}
        </label>
        {description && (
          <p className="text-[12px] text-[var(--ink-muted)] mt-0.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <div className="min-w-[44px] min-h-[44px] flex items-center justify-end shrink-0">
        <button
          id={id}
          data-testid={testId}
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative w-12 h-7 rounded-sm border transition-[background-color,border-color] duration-[160ms] ease-[cubic-bezier(0.2,0,0,1)] flex items-center px-1 disabled:opacity-50 disabled:cursor-not-allowed ${
            checked
              ? 'bg-[var(--cta-bg)] border-[var(--cta-bg)]'
              : 'bg-[var(--surface-2)] border-[var(--border-control)]'
          }`}
        >
          <span
            className={`w-4 h-4 rounded-xs transition-transform duration-[160ms] ease-[cubic-bezier(0.2,0,0,1)] ${
              checked
                ? 'translate-x-5 bg-[var(--cta-ink)]'
                : 'translate-x-0 bg-[var(--ink-muted)]'
            }`}
          />
          {checked && (
            <span
              className="sr-only"
            >
              Enabled
            </span>
          )}
        </button>
      </div>
    </div>
  );
};

interface CheckboxProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  testId?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  testId,
}) => {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="flex items-start gap-3 min-h-[44px] py-2 cursor-pointer select-none"
    >
      <span className="min-w-[24px] min-h-[24px] flex items-center justify-center mt-0.5 relative">
        <input
          id={id}
          data-testid={testId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`w-5 h-5 rounded-xs border-2 flex items-center justify-center transition-[background-color,border-color] duration-[90ms] ${
            checked
              ? 'bg-[var(--cta-bg)] border-[var(--cta-bg)] text-[var(--cta-ink)]'
              : 'bg-[var(--surface-1)] border-[var(--border-control)] text-transparent'
          } peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent-live)]`}
        >
          <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
            <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
          </svg>
        </span>
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[14px] font-medium text-[var(--ink-primary)]">{label}</span>
        {description && (
          <span className="block text-[12px] text-[var(--ink-muted)] mt-0.5 leading-relaxed">{description}</span>
        )}
      </span>
    </label>
  );
};
