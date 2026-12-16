import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { MOTION_DURATIONS, MOTION_EASINGS } from '../../utils/motion';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-md',
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      document.body.style.overflow = 'hidden';
      const frame = requestAnimationFrame(() => closeBtnRef.current?.focus());
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      document.addEventListener('keydown', handleEscape);
      return () => {
        cancelAnimationFrame(frame);
        document.removeEventListener('keydown', handleEscape);
        document.body.style.overflow = '';
        previousFocusRef.current?.focus?.();
      };
    }
    return undefined;
  }, [isOpen, onClose]);

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          ref={overlayRef}
          onClick={handleOverlayClick}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--surface-scrim)' }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              transition: { duration: MOTION_DURATIONS.base, ease: MOTION_EASINGS.decel },
            }}
            exit={{
              opacity: 0,
              scale: 0.98,
              y: 6,
              transition: { duration: MOTION_DURATIONS.exitBase, ease: MOTION_EASINGS.accel },
            }}
            style={{ backgroundColor: 'var(--surface-1)' }}
            className={`w-full ${maxWidthClass} bg-[var(--surface-1)] border border-[var(--border-control)] shadow-matte-lg rounded-lg overflow-hidden`}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)]">
              <h2 id={titleId} className="text-[18px] font-semibold text-[var(--ink-primary)] tracking-[-0.015em]">
                {title}
              </h2>
              <button
                ref={closeBtnRef}
                type="button"
                aria-label="Close dialog"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-sm flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-3)] transition-colors duration-[160ms]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
