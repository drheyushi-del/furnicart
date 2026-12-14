import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import {
  validateLoginInput,
  validateLoginOtpCode,
  validateSignUpInput,
  type AuthUser,
  type UserNotification,
  type UserRole,
} from '../shared/catalog.ts';
import { BrandLogo } from './BrandLogo.tsx';

export type AuthMode = 'login' | 'signup';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthMode;
  initialRole?: UserRole;
  promptMessage?: string;
  onClose: () => void;
  onAuthSuccess: (payload: {
    token: string;
    user: AuthUser;
    notifications: UserNotification[];
    mode: AuthMode;
  }) => void;
}

const PRESET_GOOGLE_PROFILES: Array<{
  email: string;
  fullName: string;
  role: UserRole;
  shopName?: string;
  subtitle: string;
}> = [
  {
    email: 'clara.mendoza@gmail.com',
    fullName: 'Clara Mendoza',
    role: 'customer',
    subtitle: 'Customer Google Account · Browse, Cart & Orders',
  },
  {
    email: 'saltair321@gmail.com',
    fullName: 'Rafael Santos',
    role: 'customer',
    subtitle: 'Customer Google Account · Verified Buyer',
  },
  {
    email: 'mateo.atelier@gmail.com',
    fullName: 'Mateo Reyes',
    role: 'seller',
    shopName: 'Pampanga Timber Craft',
    subtitle: 'Seller Google Account · Workshop & AI Timber Registry',
  },
];

function GoogleGIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthModal({
  open,
  initialMode,
  initialRole = 'customer',
  promptMessage,
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [shopName, setShopName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [googleOauthConfigured, setGoogleOauthConfigured] = useState(false);
  const [googleCallbackOrigin, setGoogleCallbackOrigin] = useState('');
  const [googleChooserOpen, setGoogleChooserOpen] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleFullName, setGoogleFullName] = useState('');
  const [googleRole, setGoogleRole] = useState<UserRole>(initialRole);
  const [googleShopName, setGoogleShopName] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const popupPollRef = useRef<number | null>(null);

  const [loginChallengeToken, setLoginChallengeToken] = useState<string | null>(null);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [resendingOtp, setResendingOtp] = useState(false);
  const [resendNotice, setResendNotice] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetLoginChallenge = () => {
    setLoginChallengeToken(null);
    setMaskedEmail('');
    setPreviewCode(null);
    setOtpCode('');
    setResendingOtp(false);
    setResendNotice('');
  };

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setRole(initialRole);
      setGoogleRole(initialRole);
      setGoogleChooserOpen(false);
      setGoogleLoading(false);
      setErrors({});
      setSubmitError('');
      setSubmitting(false);
      resetLoginChallenge();

      fetch('/api/auth/google/config')
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { oauthConfigured?: boolean; callbackUrl?: string } | null) => {
          setGoogleOauthConfigured(Boolean(data?.oauthConfigured));
          if (data?.callbackUrl) {
            try {
              setGoogleCallbackOrigin(new URL(data.callbackUrl).origin);
            } catch {
              setGoogleCallbackOrigin('');
            }
          }
        })
        .catch(() => {
          setGoogleOauthConfigured(false);
          setGoogleCallbackOrigin('');
        });
    }
  }, [open, initialMode, initialRole]);

  useEffect(() => {
    if (!open) return;
    const stopPopupPoll = () => {
      if (popupPollRef.current !== null) {
        window.clearInterval(popupPollRef.current);
        popupPollRef.current = null;
      }
    };

    const handleGooglePopupMessage = (event: MessageEvent) => {
      const trustedOrigin =
        event.origin === window.location.origin ||
        (googleCallbackOrigin.length > 0 && event.origin === googleCallbackOrigin);
      if (!trustedOrigin) return;
      const msg = event.data as {
        type?: string;
        token?: string;
        user?: AuthUser;
        notifications?: UserNotification[];
        error?: string;
      } | null;

      if (!msg || !msg.type) return;
      if (msg.type === 'GOOGLE_OAUTH_ERROR') {
        stopPopupPoll();
        setGoogleLoading(false);
        setSubmitError(msg.error || 'Google Sign-In failed. Please try again.');
        return;
      }
      if (msg.type === 'GOOGLE_OAUTH_SUCCESS' && msg.token && msg.user) {
        stopPopupPoll();
        setGoogleLoading(false);
        onAuthSuccess({
          token: msg.token,
          user: msg.user,
          notifications: msg.notifications ?? [],
          mode,
        });
        onClose();
      }
    };

    window.addEventListener('message', handleGooglePopupMessage);
    return () => {
      window.removeEventListener('message', handleGooglePopupMessage);
      stopPopupPoll();
    };
  }, [open, mode, googleCallbackOrigin, onAuthSuccess, onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const isOtpStep = mode === 'login' && Boolean(loginChallengeToken);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrors({});
    setSubmitError('');
    resetLoginChallenge();
  };

  const handleBackToCredentials = () => {
    resetLoginChallenge();
    setErrors({});
    setSubmitError('');
  };

  const handleResendLoginOtp = async () => {
    if (!loginChallengeToken) return;
    setSubmitError('');
    setResendNotice('');
    setResendingOtp(true);
    try {
      const res = await fetch('/api/auth/login/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken: loginChallengeToken }),
      });

      const data = (await res.json()) as {
        sent?: boolean;
        challengeToken?: string;
        maskedEmail?: string;
        previewCode?: string;
        error?: string;
      };

      if (!res.ok || !data.sent || !data.challengeToken) {
        setSubmitError(data.error ?? 'Could not resend verification code. Please try logging in again.');
        return;
      }

      setLoginChallengeToken(data.challengeToken);
      setMaskedEmail(data.maskedEmail ?? maskedEmail);
      setPreviewCode(data.previewCode ?? null);
      setOtpCode('');
      setErrors({});
      setResendNotice('A new 6-digit verification code was sent to your email.');
    } catch {
      setSubmitError('Unable to resend verification code. Please try again.');
    } finally {
      setResendingOtp(false);
    }
  };

  const handleVerifyLoginOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!loginChallengeToken) return;
    setSubmitError('');
    setResendNotice('');

    const validation = validateLoginOtpCode(otpCode);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: loginChallengeToken,
          code: otpCode.trim(),
        }),
      });

      const data = (await res.json()) as {
        token?: string;
        user?: AuthUser;
        notifications?: UserNotification[];
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok || !data.token || !data.user) {
        if (data.errors) setErrors(data.errors);
        setSubmitError(data.error ?? 'Could not verify your code. Please check and try again.');
        return;
      }

      setPassword('');
      resetLoginChallenge();
      onAuthSuccess({
        token: data.token,
        user: data.user,
        notifications: data.notifications ?? [],
        mode: 'login',
      });
      onClose();
    } catch {
      setSubmitError('Unable to reach the verification service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleProfileSignIn = async (profile: {
    email: string;
    fullName: string;
    role: UserRole;
    shopName?: string;
  }) => {
    setSubmitError('');
    setGoogleLoading(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: profile.email.trim(),
          fullName: profile.fullName.trim(),
          role: profile.role,
          shopName: profile.role === 'seller' ? profile.shopName?.trim() : undefined,
        }),
      });

      const data = (await res.json()) as {
        token?: string;
        user?: AuthUser;
        notifications?: UserNotification[];
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        setSubmitError(data.error ?? 'Could not sign in with Google. Please try again.');
        return;
      }

      resetLoginChallenge();
      onAuthSuccess({
        token: data.token,
        user: data.user,
        notifications: data.notifications ?? [],
        mode,
      });
      onClose();
    } catch {
      setSubmitError('Unable to reach Google sign-in service. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleContinueWithGoogle = async () => {
    setSubmitError('');
    if (popupPollRef.current !== null) {
      window.clearInterval(popupPollRef.current);
      popupPollRef.current = null;
    }

    if (googleOauthConfigured) {
      setGoogleLoading(true);
      try {
        const params = new URLSearchParams({
          role,
          origin: window.location.origin,
        });
        if (role === 'seller' && shopName.trim().length > 0) {
          params.set('shopName', shopName.trim());
        }
        const res = await fetch(`/api/auth/google/url?${params.toString()}`);
        const data = (await res.json()) as { url?: string; callbackUrl?: string; error?: string };
        if (res.ok && data.url) {
          if (data.callbackUrl) {
            try {
              setGoogleCallbackOrigin(new URL(data.callbackUrl).origin);
            } catch {
              // ignore invalid URL
            }
          }
          const popup = window.open(
            data.url,
            'furnicart_google_oauth',
            'width=520,height=640,scrollbars=yes'
          );
          if (!popup) {
            setGoogleLoading(false);
            setSubmitError('Google sign-in popup was blocked by your browser. Allow popups or pick a Google profile below.');
            setGoogleChooserOpen(true);
            return;
          }
          popupPollRef.current = window.setInterval(() => {
            if (popup.closed) {
              if (popupPollRef.current !== null) {
                window.clearInterval(popupPollRef.current);
                popupPollRef.current = null;
              }
              setGoogleLoading(false);
            }
          }, 350);
          return;
        }
        if (data.error) {
          setSubmitError(data.error);
        }
      } catch {
        setSubmitError('Unable to open Google Sign-In. You can select a Google profile below.');
      }
      setGoogleLoading(false);
    }
    setGoogleChooserOpen((prev) => !prev);
  };

  const handleSubmit = async (e: FormEvent) => {
    if (isOtpStep) {
      await handleVerifyLoginOtp(e);
      return;
    }

    e.preventDefault();
    setSubmitError('');

    const validation =
      mode === 'signup'
        ? validateSignUpInput({ fullName, email, password, phone, role, shopName })
        : validateLoginInput({ email, password });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const body =
        mode === 'signup'
          ? {
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              phone: phone.trim(),
              role,
              shopName: role === 'seller' ? shopName.trim() : undefined,
            }
          : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = (await res.json()) as {
        requiresOtp?: boolean;
        challengeToken?: string;
        maskedEmail?: string;
        previewCode?: string;
        token?: string;
        user?: AuthUser;
        notifications?: UserNotification[];
        error?: string;
        errors?: Record<string, string>;
      };

      if (mode === 'login' && res.ok && data.requiresOtp && data.challengeToken) {
        setLoginChallengeToken(data.challengeToken);
        setMaskedEmail(data.maskedEmail ?? email.trim());
        setPreviewCode(data.previewCode ?? null);
        setOtpCode('');
        setResendNotice('');
        setErrors({});
        setSubmitError('');
        return;
      }

      if (!res.ok || !data.token || !data.user) {
        if (data.errors) setErrors(data.errors);
        setSubmitError(data.error ?? 'Authentication failed. Please check your details.');
        return;
      }

      setPassword('');
      resetLoginChallenge();
      onAuthSuccess({
        token: data.token,
        user: data.user,
        notifications: data.notifications ?? [],
        mode,
      });
      onClose();
    } catch {
      setSubmitError('Unable to reach the authentication service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#241714]/72 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isOtpStep
          ? 'Verify login email code'
          : mode === 'signup'
            ? 'Create FurniCart account'
            : 'Log in to FurniCart'
      }
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#241714]/15 bg-[#F7F3EA] shadow-2xl sm:max-h-[92vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#241714]/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <BrandLogo variant="compact" />
              <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#4F2117] uppercase">
                {isOtpStep ? 'Email Verification' : 'Account'}
              </p>
            </div>
            <h2 className="font-display text-xl font-semibold text-[#241714] sm:text-2xl">
              {isOtpStep
                ? 'Enter Verification Code'
                : mode === 'signup'
                  ? 'Create Your Account'
                  : 'Welcome Back'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close authentication modal"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#241714] hover:bg-[#E4D9C6] disabled:opacity-50 sm:h-9 sm:w-9 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher Tabs (hidden during step 2 OTP verification) */}
        {!isOtpStep && (
          <div className="px-4 pt-4 sm:px-6 sm:pt-5">
            <div
              role="tablist"
              aria-label="Account action"
              className="grid grid-cols-2 gap-1.5 rounded-full bg-[#EFE7D8] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`rounded-full py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#241714] text-[#F7F3EA]'
                    : 'text-[#241714]/70 hover:text-[#241714]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`rounded-full py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#241714] text-[#F7F3EA]'
                    : 'text-[#241714]/70 hover:text-[#241714]'
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
          {promptMessage && !isOtpStep && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[#4F2117]/30 bg-[#EFE3DC] px-3.5 py-2.5 text-xs font-medium text-[#241714]"
            >
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4F2117]" aria-hidden="true" />
              <span>{promptMessage}</span>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-[#9e3b2b]/45 bg-[#f9ece8] px-4 py-2.5 text-xs font-medium text-[#241714]"
            >
              {submitError}
            </div>
          )}

          {!isOtpStep && (
            <div className="space-y-3">
              <button
                type="button"
                disabled={googleLoading || submitting}
                onClick={() => void handleContinueWithGoogle()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-full border border-[#241714]/22 bg-[#FBF8F1] px-4 py-2.5 text-sm font-semibold text-[#241714] shadow-xs transition-colors hover:border-[#4F2117] hover:bg-[#EFE7D8] disabled:opacity-60 cursor-pointer"
              >
                <GoogleGIcon />
                <span>{googleLoading ? 'Connecting Google Account...' : 'Continue with Google'}</span>
              </button>

              {submitError && !googleChooserOpen && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setGoogleChooserOpen(true)}
                    className="text-[11px] font-medium text-[#4F2117] underline underline-offset-2 hover:text-[#241714] cursor-pointer"
                  >
                    Use preview Google profile selector
                  </button>
                </div>
              )}

              {googleChooserOpen && (
                <div
                  data-testid="google-profile-chooser"
                  className="space-y-3 rounded-2xl border border-[#4F2117]/25 bg-[#EFE7D8] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] font-semibold tracking-wider text-[#4F2117] uppercase">
                      Select Google Account
                    </p>
                    <button
                      type="button"
                      onClick={() => setGoogleChooserOpen(false)}
                      className="text-[11px] font-medium text-[#241714]/65 hover:text-[#241714] cursor-pointer"
                    >
                      Hide
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {PRESET_GOOGLE_PROFILES.map((profile) => (
                      <button
                        key={profile.email}
                        type="button"
                        disabled={googleLoading}
                        onClick={() => void handleGoogleProfileSignIn(profile)}
                        className="flex w-full items-center gap-3 rounded-xl border border-[#241714]/14 bg-[#FBF8F1] px-3 py-2 text-left transition-colors hover:border-[#4F2117] hover:bg-[#F7F3EA] disabled:opacity-60 cursor-pointer"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4F2117] font-mono text-xs font-semibold text-[#F7F3EA]">
                          {profile.fullName
                            .split(' ')
                            .map((part) => part[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-[#241714]">
                              {profile.fullName}
                            </p>
                            <span className="rounded-full bg-[#EFE3DC] px-2 py-0.5 font-mono text-[9px] font-semibold text-[#4F2117] uppercase">
                              {profile.role}
                            </span>
                          </div>
                          <p className="truncate font-mono text-[10px] text-[#241714]/65">
                            {profile.email}
                          </p>
                          <p className="truncate text-[10px] text-[#241714]/60">
                            {profile.subtitle}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="border-t border-[#241714]/12 pt-2.5">
                    <p className="font-mono text-[10px] font-semibold tracking-wider text-[#241714]/65 uppercase">
                      Or use custom Google account
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="email"
                        value={googleEmail}
                        onChange={(e) => setGoogleEmail(e.target.value)}
                        placeholder="yourname@gmail.com"
                        aria-label="Google email address"
                        className="rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 py-2 text-xs text-[#241714] focus:border-[#4F2117] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={googleFullName}
                        onChange={(e) => setGoogleFullName(e.target.value)}
                        placeholder="Full Name"
                        aria-label="Google full name"
                        className="rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 py-2 text-xs text-[#241714] focus:border-[#4F2117] focus:outline-none"
                      />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <select
                        value={googleRole}
                        onChange={(e) => setGoogleRole(e.target.value as UserRole)}
                        aria-label="Google account role"
                        className="rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-2.5 py-2 text-xs font-medium text-[#241714] focus:border-[#4F2117] focus:outline-none"
                      >
                        <option value="customer">Customer</option>
                        <option value="seller">Seller</option>
                      </select>
                      {googleRole === 'seller' && (
                        <input
                          type="text"
                          value={googleShopName}
                          onChange={(e) => setGoogleShopName(e.target.value)}
                          placeholder="Workshop Name"
                          aria-label="Google workshop name"
                          className="min-w-0 flex-1 rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-2.5 py-2 text-xs text-[#241714] focus:border-[#4F2117] focus:outline-none"
                        />
                      )}
                      <button
                        type="button"
                        disabled={googleLoading || !googleEmail.trim()}
                        onClick={() =>
                          void handleGoogleProfileSignIn({
                            email: googleEmail,
                            fullName:
                              googleFullName.trim() ||
                              googleEmail.split('@')[0]?.replace(/[._-]+/g, ' ') ||
                              'Google User',
                            role: googleRole,
                            shopName: googleShopName,
                          })
                        }
                        className="ml-auto shrink-0 rounded-full bg-[#4F2117] px-3.5 py-2 text-xs font-semibold text-[#F7F3EA] hover:bg-[#3B170F] disabled:opacity-50 cursor-pointer"
                      >
                        Sign In
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[#241714]/12" aria-hidden="true" />
                <span className="font-mono text-[10px] font-medium tracking-wider text-[#241714]/55 uppercase">
                  Or use email & password
                </span>
                <span className="h-px flex-1 bg-[#241714]/12" aria-hidden="true" />
              </div>
            </div>
          )}

          {isOtpStep ? (
            <>
              <div className="space-y-3 rounded-xl border border-[#4F2117]/30 bg-[#EFE3DC]/75 p-4">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#4F2117]"
                    aria-hidden="true"
                  />
                  <div className="text-xs leading-relaxed text-[#241714]">
                    <p className="font-semibold text-[#241714]">
                      One-time verification code sent to {maskedEmail}
                    </p>
                    <p className="mt-0.5 text-[#241714]/75">
                      Enter the 6-digit verification code sent to your email within 5 minutes to
                      complete log in.
                    </p>
                  </div>
                </div>

                {previewCode && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[#241714]/12 bg-[#FBF8F1] px-3.5 py-2.5">
                    <div>
                      <p className="text-[10px] font-semibold tracking-wider text-[#241714]/60 uppercase">
                        Email Preview · Verification Code
                      </p>
                      <p
                        data-testid="login-preview-code"
                        className="mt-0.5 font-mono text-lg font-bold tracking-[0.22em] text-[#241714] tabular-nums"
                      >
                        {previewCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpCode(previewCode);
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.code;
                          return next;
                        });
                        setSubmitError('');
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#241714]/20 bg-[#F7F3EA] px-3 py-1.5 text-xs font-semibold text-[#241714] hover:border-[#4F2117] hover:text-[#4F2117] whitespace-nowrap cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Use Code</span>
                    </button>
                  </div>
                )}
              </div>

              {resendNotice && (
                <p className="rounded-xl border border-[#4F2117]/25 bg-[#EFE3DC] px-3.5 py-2 text-xs font-medium text-[#241714]">
                  {resendNotice}
                </p>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-login-otp" className="block text-xs font-medium text-[#241714]">
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    disabled={resendingOtp || submitting}
                    onClick={() => void handleResendLoginOtp()}
                    className="text-xs font-semibold text-[#4F2117] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {resendingOtp ? 'Sending...' : 'Resend Code'}
                  </button>
                </div>
                <div className="relative mt-1">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/55"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-login-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit code"
                    className="w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] py-2.5 pl-9 pr-3 font-mono text-sm tracking-[0.2em] text-[#241714] focus:border-[#4F2117] focus:outline-none"
                  />
                </div>
                {errors.code && <p className="mt-1 text-xs text-[#9e3b2b]">{errors.code}</p>}
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleBackToCredentials}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-4 py-3 text-xs font-semibold text-[#241714] hover:border-[#241714] disabled:opacity-50 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-full bg-[#4F2117] px-5 py-3 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[#3B170F] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Verifying Code...' : 'Verify & Log In'}
                </button>
              </div>
            </>
          ) : (
            <>
              {mode === 'signup' && (
                <div>
                  <span className="block text-xs font-medium text-[#241714]">
                    Choose Account Type
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Account role"
                    className="mt-1.5 grid grid-cols-2 gap-2.5"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={role === 'customer'}
                      onClick={() => {
                        setRole('customer');
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.shopName;
                          return next;
                        });
                      }}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        role === 'customer'
                          ? 'border-[#4F2117] bg-[#EFE3DC] ring-1 ring-[#4F2117]'
                          : 'border-[#241714]/15 bg-[#FBF8F1] hover:border-[#241714]/35'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#241714]">
                        <ShoppingBag
                          className={`h-3.5 w-3.5 ${role === 'customer' ? 'text-[#4F2117]' : 'text-[#241714]/60'}`}
                          aria-hidden="true"
                        />
                        <span>Customer</span>
                      </span>
                      <span className="text-[11px] leading-snug text-[#241714]/70">
                        Buy furniture & track orders
                      </span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={role === 'seller'}
                      onClick={() => setRole('seller')}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        role === 'seller'
                          ? 'border-[#4F2117] bg-[#EFE3DC] ring-1 ring-[#4F2117]'
                          : 'border-[#241714]/15 bg-[#FBF8F1] hover:border-[#241714]/35'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#241714]">
                        <Store
                          className={`h-3.5 w-3.5 ${role === 'seller' ? 'text-[#4F2117]' : 'text-[#241714]/60'}`}
                          aria-hidden="true"
                        />
                        <span>Seller</span>
                      </span>
                      <span className="text-[11px] leading-snug text-[#241714]/70">
                        Sell pieces & manage shipments
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {mode === 'signup' && role === 'seller' && (
                <div>
                  <label htmlFor="auth-shopname" className="block text-xs font-medium text-[#241714]">
                    Shop / Workshop Name
                  </label>
                  <div className="relative mt-1">
                    <Store
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/55"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-shopname"
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Pampanga Timber Craft"
                      className="w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] py-2.5 pl-9 pr-3 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                  </div>
                  {errors.shopName && (
                    <p className="mt-1 text-xs text-[#9e3b2b]">{errors.shopName}</p>
                  )}
                </div>
              )}

              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-medium text-[#241714]">
                    Full Name
                  </label>
                  <div className="relative mt-1">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/55"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={role === 'seller' ? 'Mateo Reyes' : 'Clara Mendoza'}
                      className="w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] py-2.5 pl-9 pr-3 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                  </div>
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-[#9e3b2b]">{errors.fullName}</p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#241714]">
                  Email Address
                </label>
                <div className="relative mt-1">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/55"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.ph"
                    className="w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] py-2.5 pl-9 pr-3 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-[#9e3b2b]">{errors.email}</p>}
              </div>

              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-phone" className="block text-xs font-medium text-[#241714]">
                    Mobile Number <span className="text-[#241714]/55">(optional)</span>
                  </label>
                  <div className="relative mt-1">
                    <Phone
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/55"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0917 123 4567"
                      className="w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] py-2.5 pl-9 pr-3 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                  </div>
                  {errors.phone && <p className="mt-1 text-xs text-[#9e3b2b]">{errors.phone}</p>}
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#241714]">
                  Password
                </label>
                <div className="relative mt-1">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/55"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                    className="w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] py-2.5 pl-9 pr-10 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#241714]/55 hover:text-[#241714] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-[#9e3b2b]">{errors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#4F2117] px-5 py-3 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[#3B170F] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? mode === 'signup'
                    ? 'Creating Account...'
                    : 'Sending Verification Code...'
                  : mode === 'signup'
                    ? role === 'seller'
                      ? 'Create Seller Account'
                      : 'Create Account'
                    : 'Log In'}
              </button>

              <p className="text-center text-xs text-[#241714]/65">
                {mode === 'signup' ? (
                  <>
                    Already have a FurniCart account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#4F2117] hover:underline cursor-pointer"
                    >
                      Log in
                    </button>
                  </>
                ) : (
                  <>
                    New to FurniCart?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-[#4F2117] hover:underline cursor-pointer"
                    >
                      Create an account
                    </button>
                  </>
                )}
              </p>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
