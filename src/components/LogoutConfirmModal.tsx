import { useEffect, useState } from 'react';
import type { AuthUser } from '../shared/catalog.ts';
import { UserAvatar } from './UserAvatar.tsx';

interface LogoutConfirmModalProps {
  open: boolean;
  user: AuthUser | null;
  authToken: string | null;
  onClose: () => void;
  onConfirmLoggedOut: () => void;
}

export function LogoutConfirmModal({
  open,
  user,
  authToken,
  onClose,
  onConfirmLoggedOut,
}: LogoutConfirmModalProps) {
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (open) {
      setLoggingOut(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loggingOut) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, loggingOut, onClose]);

  if (!open || !user) return null;

  const handleConfirmYes = async () => {
    setLoggingOut(true);
    try {
      if (authToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      }
    } catch {
      // Clear local session cleanly even if the network request fails.
    } finally {
      setLoggingOut(false);
      onConfirmLoggedOut();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241714]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loggingOut) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-3xl border border-[#241714]/15 bg-[#F7F3EA] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <UserAvatar
            src={user.avatarUrl}
            fullName={user.fullName}
            sizeClass="h-12 w-12 text-sm"
            imageClassName="border border-[#4F2117]/30 object-cover shadow-sm"
          />
          <h2
            id="logout-confirm-title"
            className="mt-4 font-display text-2xl font-semibold text-[#241714]"
          >
            Sign out of FurniCart?
          </h2>
          <p className="mt-1.5 text-xs text-[#241714]/70">
            Signed in as <strong className="text-[#241714]">{user.fullName}</strong> (
            <span className="font-mono text-[#241714]">{user.email}</span>)
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={loggingOut}
            onClick={onClose}
            className="min-h-[44px] rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-5 py-2.5 text-sm font-semibold text-[#241714] transition-colors hover:border-[#241714] disabled:opacity-50 cursor-pointer"
          >
            Stay Signed In
          </button>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleConfirmYes()}
            className="min-h-[44px] rounded-full bg-[#4F2117] px-5 py-2.5 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[#3B170F] disabled:opacity-60 cursor-pointer"
          >
            {loggingOut ? 'Signing Out...' : 'Sign Out'}
          </button>
        </div>
      </div>
    </div>
  );
}
