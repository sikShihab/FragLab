import { ArrowRight, Check, KeyRound, Lock, Mail, Phone, UserPlus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  requestPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  updateAccountPassword,
} from '../lib/auth';
import { FL_EASE } from '../lib/environments';
import type { AuthMode, AuthUser, UserProfile } from '../types/fragrance';

export type AuthModalTab = 'signin' | 'signup' | 'reset' | 'set_password';

interface AuthModalProps {
  open: boolean;
  initialTab?: AuthModalTab;
  authMode: AuthMode;
  onClose: () => void;
  onAuthenticated: (user: AuthUser, profile: UserProfile | null) => Promise<void>;
  onRecoveryComplete?: () => void;
}

export function AuthModal({
  open,
  initialTab = 'signin',
  onClose,
  onAuthenticated,
  onRecoveryComplete,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthModalTab>(initialTab);
  const [identifier, setIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setErrorMsg(null);
      setInfoMsg(null);
    }
  }, [open, initialTab]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (res.redirected) {
        setInfoMsg('Complete Google sign-in in the opened window to continue.');
        return;
      }
      if (res.user) {
        await onAuthenticated(res.user, res.profile);
        toast.success(`Signed in with Google as ${res.profile?.displayName || res.user.email}`);
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      if (tab === 'signin') {
        const res = await signInWithEmail(identifier, password);
        await onAuthenticated(res.user, res.profile);
        const label =
          res.profile?.displayName ||
          (res.user.email.endsWith('@phone.fraglab.local') ? res.user.phone : res.user.email) ||
          res.user.email;
        toast.success(`Signed in as ${label}`);
        setPassword('');
        onClose();
      } else if (tab === 'signup') {
        const res = await signUpWithEmail({
          email: identifier,
          phone: phone.trim() || undefined,
          password,
          displayName: displayName.trim() || undefined,
          username: username.trim() || undefined,
        });
        if (res.needsEmailConfirmation) {
          setInfoMsg('Check your inbox to confirm your email address, then sign in.');
          setPassword('');
        } else if (res.user) {
          await onAuthenticated(res.user, res.profile);
          toast.success('Profile created — your shelf is synced');
          setPassword('');
          onClose();
        }
      } else if (tab === 'reset') {
        const res = await requestPasswordReset(identifier);
        setInfoMsg(res.message);
      } else if (tab === 'set_password') {
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        await updateAccountPassword({ newPassword: password });
        toast.success('Password updated');
        setPassword('');
        setConfirmPassword('');
        onRecoveryComplete?.();
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Request could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.18, ease: FL_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="lg-panel relative w-full max-w-md overflow-hidden text-black"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="lg-btn absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="border-b-4 border-black bg-[#CCFF00] px-6 py-5 sm:px-7">
              <img
                src="/assets/aistudio/fragrancelab-horizontal-dark_9cfaef60.png"
                alt="FragranceLab"
                className="h-6 w-auto object-contain"
              />
              <h2
                id="auth-modal-title"
                className="mt-1 font-display text-3xl font-normal uppercase leading-none text-black"
              >
                {tab === 'signin' && 'Sign In'}
                {tab === 'signup' && 'Create Profile'}
                {tab === 'reset' && 'Reset Password'}
                {tab === 'set_password' && 'Set New Password'}
              </h2>
              <p className="mt-1.5 text-xs font-medium text-black">
                {tab === 'signin' && 'Restore saved bottles, decants, batch notes, and wear logs.'}
                {tab === 'signup' && 'Saved bottles merge automatically once you register.'}
                {tab === 'reset' && 'Enter your email address for recovery instructions.'}
                {tab === 'set_password' && 'Choose an 8+ character password.'}
              </p>
            </div>

            {tab !== 'set_password' && (
              <div className="px-6 pt-4 sm:px-7">
                <div
                  role="tablist"
                  aria-label="Sign in or register"
                  className="lg-pill-track grid grid-cols-2 p-1 text-xs"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'signin'}
                    onClick={() => {
                      setTab('signin');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`lg-pill py-2 text-xs ${
                      tab === 'signin' ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'signup'}
                    onClick={() => {
                      setTab('signup');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`lg-pill py-2 text-xs ${
                      tab === 'signup' ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                    }`}
                  >
                    Create Profile
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5 sm:px-7">
              {(tab === 'signin' || tab === 'signup') && (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={submitting || googleSubmitting}
                    onClick={handleGoogleSignIn}
                    className="lg-btn flex h-11 w-full items-center justify-center gap-2.5 text-xs disabled:opacity-60"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>
                      {googleSubmitting ? 'Connecting Google…' : 'Continue with Google'}
                    </span>
                  </button>

                  <div className="flex items-center gap-3 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                    <span className="h-[3px] flex-1 bg-black" />
                    <span>or email / phone</span>
                    <span className="h-[3px] flex-1 bg-black" />
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-[4px] border-4 border-black bg-[#CCFF00] px-3.5 py-2.5 text-xs font-bold text-black"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-[4px] border-4 border-black bg-[#121212] px-3.5 py-2.5 text-xs font-medium text-white"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#CCFF00]" aria-hidden="true" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {tab === 'signup' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
                    Display Name
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={60}
                      placeholder="Clara Laurent"
                      className="lg-input mt-1.5 h-10 w-full px-3 text-xs font-medium"
                    />
                  </label>
                  <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
                    Handle
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      maxLength={32}
                      placeholder="clara_notes"
                      className="lg-input mt-1.5 h-10 w-full px-3 font-mono-tabular text-xs font-bold"
                    />
                  </label>
                </div>
              )}

              {tab !== 'set_password' && (
                <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
                  {tab === 'signup' ? 'Email Address (or leave blank for phone)' : 'Email or Phone Number'}
                  <div className="relative mt-1.5">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                      aria-hidden="true"
                    />
                    <input
                      type={tab === 'signup' ? 'email' : 'text'}
                      required={tab !== 'signup' || !phone.trim()}
                      autoComplete={tab === 'signup' ? 'email' : 'username'}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={tab === 'signup' ? 'name@example.com' : 'email or +1 555 234 5678'}
                      className="lg-input h-10 w-full pl-9 pr-3 text-xs font-medium"
                    />
                  </div>
                </label>
              )}

              {tab === 'signup' && (
                <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
                  Phone Number (optional if email provided)
                  <div className="relative mt-1.5">
                    <Phone
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                      aria-hidden="true"
                    />
                    <input
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 555 234 5678"
                      className="lg-input h-10 w-full pl-9 pr-3 font-mono-tabular text-xs font-bold"
                    />
                  </div>
                </label>
              )}

              {(tab === 'signin' || tab === 'signup' || tab === 'set_password') && (
                <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
                  {tab === 'set_password' ? 'New Password' : 'Password'}
                  <div className="relative mt-1.5">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                      aria-hidden="true"
                    />
                    <input
                      type="password"
                      required
                      minLength={tab === 'signin' ? 1 : 8}
                      autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={tab === 'signin' ? 'Enter password' : 'Minimum 8 characters'}
                      className="lg-input h-10 w-full pl-9 pr-3 text-xs font-medium"
                    />
                  </div>
                </label>
              )}

              {tab === 'set_password' && (
                <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
                  Confirm Password
                  <div className="relative mt-1.5">
                    <KeyRound
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                      aria-hidden="true"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="lg-input h-10 w-full pl-9 pr-3 text-xs font-medium"
                    />
                  </div>
                </label>
              )}

              <div className="flex items-center justify-between pt-2">
                {tab === 'signin' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('reset');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="font-mono-tabular text-xs font-bold uppercase underline decoration-2 underline-offset-4 hover:text-[#475569]"
                  >
                    Forgot password?
                  </button>
                ) : tab === 'reset' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signin');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="font-mono-tabular text-xs font-bold uppercase underline decoration-2 underline-offset-4 hover:text-[#475569]"
                  >
                    Back to Sign In
                  </button>
                ) : (
                  <span className="font-mono-tabular text-[11px] font-bold text-[#475569]">
                    8+ chars
                  </span>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="lg-btn-primary inline-flex min-h-[42px] items-center gap-2 px-5 text-xs disabled:opacity-50"
                >
                  {tab === 'signup' && <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>
                    {submitting
                      ? 'Please wait…'
                      : tab === 'signin'
                      ? 'Sign In'
                      : tab === 'signup'
                      ? 'Create Profile'
                      : tab === 'reset'
                      ? 'Send Reset'
                      : 'Update Password'}
                  </span>
                  {!submitting && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
