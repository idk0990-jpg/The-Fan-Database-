import { Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import React, { useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  auth,
  googleProvider,
  isVerifiedAdminUser,
} from '../utils/firebase';

interface AdminPinModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsSigningIn(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, googleProvider);
      if (isVerifiedAdminUser(result.user)) {
        onSuccess();
      } else {
        const signedInEmail = result.user.email || 'this account';
        await signOut(auth);
        setErrorMsg(
          `Signed in as ${signedInEmail}, which is not an administrator account. Please sign in with ${ADMIN_EMAIL}.`
        );
      }
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Sign-in was cancelled. Please try again.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Sign-in popup was blocked by your browser. Please allow popups and try again.'
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not complete Google Sign-In.'
        );
      }
    } finally {
      setIsSigningIn(false);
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
            Sign in with your administrator Google account to create, edit, or sync profiles and categories worldwide.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FCE8E6] text-[#C5221F] px-4 py-3 text-xs font-medium"
          >
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isSigningIn}
          className="w-full min-h-[48px] px-5 rounded-full bg-[#1A73E8] text-white text-sm font-semibold hover:bg-[#1558D6] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {isSigningIn ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ShieldCheck className="w-4 h-4" />
          )}
          <span>
            {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
          </span>
        </button>
      </div>
    </div>
  );
};
