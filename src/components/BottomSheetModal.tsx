import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { pushBackHandler } from '../lib/backStack';

interface BottomSheetModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  maxWidthClass?: string;
  formId?: string;
  onSubmit?: (e: React.FormEvent) => void;
}

export function BottomSheetModal({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
  maxWidthClass = 'max-w-md',
  formId,
  onSubmit,
}: BottomSheetModalProps) {
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const remove = pushBackHandler(onClose);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      remove();
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const handleFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return;
    window.setTimeout(() => {
      try {
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } catch {
        // ignore
      }
    }, 220);
  };

  const innerContent = (
    <>
      <div className="shrink-0 px-5 pt-2.5 pb-2">
        <div
          aria-hidden="true"
          className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-[#C9C6BE] sm:hidden dark:bg-[#4B4466]"
        />
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-display text-[23px] font-semibold leading-tight text-[#1C1C1E] dark:text-[#F3F1F8]">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#1C1C1E] hover:bg-black/5 active:scale-90 dark:text-[#F3F1F8] dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={scrollBodyRef}
        onFocusCapture={handleFocusCapture}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-2"
      >
        {children}
      </div>

      {footer && (
        <div
          className="shrink-0 border-t border-[#E6E3DA] bg-[#FAF9F5]/95 px-5 pt-2.5 dark:border-[#39334F] dark:bg-[#211E2D]/95"
          style={{ paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom, 0px))' }}
        >
          {footer}
        </div>
      )}
      {!footer && (
        <div
          className="shrink-0"
          style={{ height: 'max(0.85rem, env(safe-area-inset-bottom, 0px))' }}
        />
      )}
    </>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          {onSubmit ? (
            <motion.form
              id={formId}
              initial={{ y: 48, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 48, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={onSubmit}
              className={`paper-card flex max-h-[calc(100%-8px)] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[28px] !bg-[#FAF9F5] sm:max-h-[90dvh] sm:rounded-[28px] dark:!bg-[#211E2D]`}
            >
              {innerContent}
            </motion.form>
          ) : (
            <motion.div
              initial={{ y: 48, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 48, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
              className={`paper-card flex max-h-[calc(100%-8px)] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[28px] !bg-[#FAF9F5] sm:max-h-[90dvh] sm:rounded-[28px] dark:!bg-[#211E2D]`}
            >
              {innerContent}
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
