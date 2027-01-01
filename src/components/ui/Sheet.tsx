import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Sheet: React.FC<SheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'md:max-w-[480px]',
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="animate-backdrop fixed inset-0 bg-black/70 backdrop-blur-[6px]"
      />

      {/* Sheet / Modal Surface */}
      <div
        className={`animate-sheet relative z-10 flex w-full flex-col overflow-hidden rounded-t-[24px] border border-white/10 bg-[#111114] md:rounded-[20px] ${maxWidthClass} max-h-[88dvh] md:max-h-[calc(100vh-3rem)]`}
      >
        {/* Mobile grab handle */}
        <div className="flex shrink-0 justify-center pt-2.5 pb-1 md:hidden">
          <span className="h-1 w-9 rounded-full bg-white/15" />
        </div>

        {/* Header */}
        <div className="hairline-b flex shrink-0 items-center justify-between px-5 pt-2 pb-4 md:px-6 md:pt-5">
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[12px] text-[#71717A]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#71717A] transition hover:bg-white/6 hover:text-[#F4F4F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="pb-safe min-h-0 flex-1 overflow-y-auto px-5 py-5 md:px-6">{children}</div>
      </div>
    </div>,
    document.body
  );
};
