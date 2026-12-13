import { Lock, ShieldCheck, X } from 'lucide-react';
import React, { useState } from 'react';

interface AdminPinModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

const ADMIN_PIN = '4321';

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() === ADMIN_PIN) {
      onSuccess();
    } else {
      setError(true);
    }
  };

  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Login"
    >
      <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between">
          <div className="w-11 h-11 rounded-2xl bg-[#E8F0FE] text-[#1967D2] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
            aria-label="Close login modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#202124]">Admin Login</h2>
          <p className="text-sm text-[#5F6368] mt-1">
            Enter the administrator PIN to create, edit, or delete profiles.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-pin-input" className="text-xs font-medium text-[#5F6368]">
              PIN Code
            </label>
            <input
              id="admin-pin-input"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError(false);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[#F8F9FA] border border-[#E8EAED] text-center text-xl tracking-[0.4em] font-bold text-[#202124] focus:outline-none focus:border-[#1A73E8]"
            />
            {error && (
              <p className="text-xs font-medium text-[#C5221F]">
                Incorrect PIN. Please try again.
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-full bg-[#1A73E8] text-white text-sm font-semibold hover:bg-[#1558D6] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Unlock Admin Mode</span>
          </button>
        </form>
      </div>
    </div>
  );
};
