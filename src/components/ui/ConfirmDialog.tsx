import React from 'react';
import { Sheet } from './Sheet';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onClose,
}) => (
  <Sheet open={open} onClose={onClose} title={title} maxWidthClass="md:max-w-[400px]">
    <p className="text-[14px] leading-relaxed text-[#A1A1AA]">{description}</p>
    <div className="mt-6 flex items-center justify-end gap-2.5">
      <button type="button" onClick={onClose} className="btn-ghost">
        {cancelLabel}
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          onClose();
        }}
        className={danger ? 'btn-danger' : 'btn-primary'}
      >
        {confirmLabel}
      </button>
    </div>
  </Sheet>
);
