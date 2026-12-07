import { ArrowRight, Check, KeyRound, Lock, Mail, UserPlus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  requestPasswordReset,
  signInWithEmail,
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
  authMode,
  onClose,
  onAuthenticated,
  onRecoveryComplete,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthModalTab>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setErrorMsg(null);
      setInfoMsg(null);
    }
  }, [open, initialTab]);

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
        const res = await signInWithEmail(email, password);
        await onAuthenticated(res.user, res.profile);
        toast.success(`Signed in as ${res.profile?.displayName || res.user.email}`);
        setPassword('');
        onClose();
      } else if (tab === 'signup') {
        const res = await signUpWithEmail({
          email,
          password,
          displayName: displayName.trim() || undefined,
          username: username.trim() || undefined,
        });
        if (res.needsEmailConfirmation) {
          setInfoMsg(
            'Account created. Check your inbox to confirm your email address, then sign in.'
          );
          setPassword('');
        } else if (res.user) {
          await onAuthenticated(res.user, res.profile);
          toast.success('Account created — your shelf is now synced');
          setPassword('');
          onClose();
        }
      } else if (tab === 'reset') {
        const res = await requestPasswordReset(email);
        setInfoMsg(res.message);
      } else if (tab === 'set_password') {
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        await updateAccountPassword({ newPassword: password });
        toast.success('Password updated successfully');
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
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--backdrop-scrim)] p-4 backdrop-blur-[6px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.22, ease: FL_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="lg-panel relative w-full max-w-md overflow-hidden rounded-2xl text-[var(--text-primary)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="lg-btn absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="border-b border-[var(--border-hairline)] px-6 py-5 sm:px-7">
              <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                Collector Ledger · {authMode === 'supabase' ? 'Cloud Sync' : 'Archive Account'}
              </p>
              <h2
                id="auth-modal-title"
                className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)]"
              >
                {tab === 'signin' && 'Sign In to Your Shelf'}
                {tab === 'signup' && 'Create Collector Account'}
                {tab === 'reset' && 'Reset Password'}
                {tab === 'set_password' && 'Set New Password'}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {tab === 'signin' &&
                  'Restore your saved bottles, decants, batch notes, and collector profile across sessions.'}
                {tab === 'signup' &&
                  'Any bottles or wishlist items added before signing in will merge automatically into your shelf.'}
                {tab === 'reset' &&
                  'Enter your registered email address to receive password recovery instructions.'}
                {tab === 'set_password' &&
                  'Choose a new 8+ character password for your FragranceLab account.'}
              </p>
            </div>

            {tab !== 'set_password' && (
              <div className="px-6 pt-4 sm:px-7">
                <div
                  role="tablist"
                  aria-label="Account actions"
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
                    className={`lg-pill py-2 font-semibold uppercase tracking-[0.12em] ${
                      tab === 'signin'
                        ? 'lg-pill-active'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
                    className={`lg-pill py-2 font-semibold uppercase tracking-[0.12em] ${
                      tab === 'signup'
                        ? 'lg-pill-active'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5 sm:px-7">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-[rgba(122,46,29,0.3)] bg-[#FAF0EC] px-3.5 py-2.5 text-xs text-[#7A2E1D]"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-[rgba(108,128,112,0.4)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6C8070]" aria-hidden="true" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {tab === 'signup' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs text-[var(--text-secondary)]">
                    Display Name
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={60}
                      placeholder="Clara Laurent"
                      className="lg-input mt-1.5 h-10 w-full px-3 text-xs placeholder:text-[var(--text-muted)]"
                    />
                  </label>
                  <label className="block text-xs text-[var(--text-secondary)]">
                    Handle (optional)
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      maxLength={32}
                      placeholder="clara_olfactive"
                      className="lg-input mt-1.5 h-10 w-full px-3 font-mono-tabular text-xs placeholder:text-[var(--text-muted)]"
                    />
                  </label>
                </div>
              )}

              {tab !== 'set_password' && (
                <label className="block text-xs text-[var(--text-secondary)]">
                  Email Address
                  <div className="relative mt-1.5">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="collector@atelier.com"
                      className="lg-input h-10 w-full pl-9 pr-3 text-xs placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </label>
              )}

              {(tab === 'signin' || tab === 'signup' || tab === 'set_password') && (
                <label className="block text-xs text-[var(--text-secondary)]">
                  {tab === 'set_password' ? 'New Password' : 'Password'}
                  <div className="relative mt-1.5">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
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
                      className="lg-input h-10 w-full pl-9 pr-3 text-xs placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </label>
              )}

              {tab === 'set_password' && (
                <label className="block text-xs text-[var(--text-secondary)]">
                  Confirm Password
                  <div className="relative mt-1.5">
                    <KeyRound
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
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
                      className="lg-input h-10 w-full pl-9 pr-3 text-xs placeholder:text-[var(--text-muted)]"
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
                    className="text-xs text-[var(--text-secondary)] underline decoration-[var(--border-hairline-strong)] underline-offset-4 hover:text-[var(--accent-primary)]"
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
                    className="text-xs text-[var(--text-secondary)] underline decoration-[var(--border-hairline-strong)] underline-offset-4 hover:text-[var(--accent-primary)]"
                  >
                    Back to Sign In
                  </button>
                ) : (
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    8+ character password
                  </span>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="lg-btn-primary inline-flex min-h-[40px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.12em] disabled:opacity-50"
                >
                  {tab === 'signup' && <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>
                    {submitting
                      ? 'Please wait…'
                      : tab === 'signin'
                      ? 'Sign In'
                      : tab === 'signup'
                      ? 'Create Account'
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
