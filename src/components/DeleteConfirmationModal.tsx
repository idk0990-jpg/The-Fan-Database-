import { Trash2, X } from 'lucide-react';
import React, { useEffect } from 'react';

interface DeleteConfirmationModalProps {
  itemType: 'Profile' | 'News';
  itemTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  itemType,
  itemTitle,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-title"
      onClick={onCancel}
    >
      <div
        className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#FCE8E6] text-[#C5221F] flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <h2
              id="delete-confirm-title"
              className="text-lg sm:text-xl font-bold text-[#202124]"
            >
              Delete {itemType}?
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] min-w-[40px] -mr-1 -mt-1 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer shrink-0"
            aria-label="Cancel deletion"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm sm:text-[15px] leading-relaxed text-[#3C4043]">
          Are you sure you want to delete &lsquo;{itemTitle}&rsquo;? You can restore it from the Admin Trash bin if needed.
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#F1F3F4] text-[#3C4043] text-sm font-medium hover:bg-[#E8EAED] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#C5221F] text-white text-sm font-semibold hover:bg-[#A50E0E] transition-colors cursor-pointer"
          >
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );
};
