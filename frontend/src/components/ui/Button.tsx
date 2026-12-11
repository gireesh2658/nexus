import React, { type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'md' | 'lg' | 'icon';
  fullWidth?: boolean;
}

/**
 * Calibrated instrument button:
 * - Ink-filled primary CTA (never filled with accent hue; reserve accent for live markers & focus rings)
 * - 4px machined radius, min 44x44px touch target, 90ms press response
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', children, isLoading, variant = 'primary', size = 'md', fullWidth, disabled, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center gap-2 rounded-sm font-medium text-[14px] leading-none transition-[background-color,border-color,color,transform,opacity] duration-[90ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 select-none';

    const variants = {
      primary:
        'bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-bg-hover)] border border-transparent',
      secondary:
        'bg-[var(--surface-1)] text-[var(--ink-primary)] border border-[var(--border-control)] hover:bg-[var(--surface-2)]',
      danger:
        'bg-[var(--status-danger)] text-[var(--status-danger-ink)] border border-transparent hover:opacity-90',
      ghost:
        'bg-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-2)] border border-transparent',
    };

    const sizes = {
      md: 'min-h-[44px] px-4 py-2.5',
      lg: 'min-h-[48px] px-5 py-3 text-[15px]',
      icon: 'min-h-[44px] min-w-[44px] w-11 h-11 p-0',
    };

    const widthClass = fullWidth ? 'w-full' : '';

    return (
      <button
        ref={ref}
        disabled={isLoading || disabled}
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${widthClass} ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Working...</span>
          </>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
