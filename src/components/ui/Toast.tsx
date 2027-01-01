import React from 'react';
import { useAppStore } from '../../store/useAppStore';

export const Toast: React.FC = () => {
  const { toast, dismissToast } = useAppStore();
  if (!toast) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(82px+var(--safe-bottom))] z-50 flex justify-center px-4 lg:bottom-6"
      aria-live="polite"
    >
      <div className="animate-sheet pointer-events-auto flex items-center gap-4 rounded-2xl border border-white/12 bg-[#18181B]/95 px-4 py-2.5 text-[13px] text-[#F4F4F5] backdrop-blur-xl">
        <span>{toast.message}</span>
        {toast.undo && (
          <button
            type="button"
            onClick={() => {
              toast.undo?.();
              dismissToast();
            }}
            className="font-semibold text-[#F4F4F5] underline underline-offset-4 transition hover:opacity-80"
          >
            Undo
          </button>
        )}
      </div>
    </div>
  );
};
