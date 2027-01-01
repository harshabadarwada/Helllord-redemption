import React from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
    {icon && <div className="mb-3 text-[#52525B]">{icon}</div>}
    <p className="text-[15px] font-medium tracking-[-0.01em] text-[#E4E4E7]">{title}</p>
    <p className="mt-1.5 max-w-[320px] text-[13px] leading-relaxed text-[#71717A]">{description}</p>
    {actionLabel && onAction && (
      <button type="button" onClick={onAction} className="btn-primary mt-5">
        {actionLabel}
      </button>
    )}
  </div>
);
