import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, KeyRound, Lock, Mail, Phone, UserPlus } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export type AuthFormEmailMode = 'signin' | 'signup' | 'reset';

export interface AuthFormEmailPayload {
  mode: AuthFormEmailMode;
  email: string;
  phone?: string;
  password: string;
  displayName?: string;
  username?: string;
}

export interface AuthFormProps {
  className?: string;
  onGoogleSignIn?: () => Promise<void> | void;
  onEmailSubmit?: (payload: AuthFormEmailPayload) => Promise<string | void> | void;
  initialEmail?: string;
}

export const AuthForm: React.FC<AuthFormProps> = ({
  className,
  onGoogleSignIn,
  onEmailSubmit,
  initialEmail = '',
}) => {
  const [identifier, setIdentifier] = useState(initialEmail);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [emailMode, setEmailMode] = useState<AuthFormEmailMode>('signin');
  const [stepExpanded, setStepExpanded] = useState(false);

  const [busyProvider, setBusyProvider] = useState<'google' | 'email' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (stepExpanded && emailMode !== 'reset') {
      passwordInputRef.current?.focus();
    }
  }, [stepExpanded, emailMode]);

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!onGoogleSignIn) {
      setInfoMsg('Google Sign-In is currently unavailable. Sign in with email or phone below.');
      return;
    }
    setBusyProvider('google');
    try {
      await onGoogleSignIn();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Google sign-in could not be completed.'
      );
    } finally {
      setBusyProvider(null);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedIdentifier = identifier.trim();
    const trimmedPhone = phone.trim();

    if (emailMode === 'signup') {
      if (!trimmedIdentifier && !trimmedPhone) {
        setErrorMsg('Enter an email address or a phone number to register.');
        return;
      }
      if (trimmedIdentifier && !trimmedIdentifier.includes('@')) {
        setErrorMsg('Enter a valid email address or leave email blank and use phone number.');
        return;
      }
    } else if (!trimmedIdentifier) {
      setErrorMsg('Enter your email address or phone number to continue.');
      return;
    }

    if (!stepExpanded) {
      setStepExpanded(true);
      return;
    }

    if (emailMode !== 'reset' && !password) {
      setErrorMsg('Enter your password to continue.');
      return;
    }
    if (emailMode === 'signup' && password.length < 8) {
      setErrorMsg('Choose a password with at least 8 characters.');
      return;
    }

    if (!onEmailSubmit) {
      setInfoMsg(`Ready to authenticate ${trimmedIdentifier || trimmedPhone}.`);
      return;
    }

    setBusyProvider('email');
    try {
      const resultMessage = await onEmailSubmit({
        mode: emailMode,
        email: trimmedIdentifier,
        phone: trimmedPhone || undefined,
        password,
        displayName: displayName.trim() || undefined,
        username: username.trim() || undefined,
      });
      if (typeof resultMessage === 'string' && resultMessage.trim()) {
        setInfoMsg(resultMessage);
        setPassword('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete authentication.');
    } finally {
      setBusyProvider(null);
    }
  };

  const isBusy = busyProvider !== null;

  return (
    <form
      onSubmit={handleFormSubmit}
      className={cn(
        'flex w-full max-w-[420px] flex-col gap-4 rounded-[8px] border-4 border-black bg-white p-6 text-black shadow-[8px_8px_0_0_#000] sm:p-7',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b-4 border-black pb-4">
        <img
          src="/assets/aistudio/fragrancelab-horizontal-dark_9cfaef60.png"
          alt="FragranceLab"
          className="h-7 w-auto object-contain"
        />
        <span className="rotate-2 rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.1em] text-black">
          Access
        </span>
      </div>

      <div>
        <h2 className="font-display text-4xl font-normal uppercase leading-[0.9] text-black">
          Welcome
        </h2>
        <p className="mt-1.5 font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-[#475569]">
          {stepExpanded && emailMode === 'signup'
            ? 'Create member profile'
            : stepExpanded && emailMode === 'reset'
            ? 'Reset access password'
            : 'Sign in with Google, email, or phone'}
        </p>
      </div>

      <div className="flex flex-col gap-3 pt-1">
        <button
          type="button"
          disabled={isBusy}
          onClick={handleGoogleClick}
          className="lg-btn flex h-12 w-full items-center justify-center gap-2.5 px-4 text-xs"
        >
          <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          <span>
            {busyProvider === 'google' ? 'Connecting Google…' : 'Continue with Google'}
          </span>
        </button>
      </div>

      <div className="my-1 flex items-center gap-3">
        <span className="h-[3px] flex-1 bg-black" />
        <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#475569]">
          or
        </span>
        <span className="h-[3px] flex-1 bg-black" />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-[4px] border-4 border-black bg-[#CCFF00] px-3 py-2 text-xs font-bold text-black"
        >
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[4px] border-4 border-black bg-[#121212] px-3 py-2 text-xs font-medium text-white"
        >
          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#CCFF00]" aria-hidden="true" />
          <span>{infoMsg}</span>
        </div>
      )}

      {stepExpanded && (
        <div className="grid grid-cols-2 gap-1 rounded-[8px] border-4 border-black bg-white p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setEmailMode('signin');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={cn(
              'rounded-[4px] py-2 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] transition-colors',
              emailMode === 'signin'
                ? 'border-2 border-black bg-[#CCFF00] text-black'
                : 'text-[#475569] hover:text-black'
            )}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setEmailMode('signup');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={cn(
              'rounded-[4px] py-2 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] transition-colors',
              emailMode === 'signup'
                ? 'border-2 border-black bg-[#CCFF00] text-black'
                : 'text-[#475569] hover:text-black'
            )}
          >
            Create Account
          </button>
        </div>
      )}

      <div className="space-y-3">
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
            aria-hidden="true"
          />
          <input
            type={emailMode === 'signup' ? 'email' : 'text'}
            name="identifier"
            required={emailMode !== 'signup' || !phone.trim()}
            autoComplete={emailMode === 'signup' ? 'email' : 'username'}
            aria-label={emailMode === 'signup' ? 'Email address' : 'Email or phone number'}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={emailMode === 'signup' ? 'Email (optional if phone set)' : 'Email or Phone Number'}
            className="lg-input h-11 w-full pl-9 pr-3 text-sm font-medium"
          />
        </div>

        {stepExpanded && emailMode === 'signup' && (
          <>
            <div className="relative">
              <Phone
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                aria-hidden="true"
              />
              <input
                type="tel"
                name="phone"
                autoComplete="tel"
                aria-label="Phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone Number (e.g. +1 555 234 5678)"
                className="lg-input h-11 w-full pl-9 pr-3 font-mono-tabular text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={60}
                aria-label="Display name"
                placeholder="Display Name"
                className="lg-input h-10 w-full px-3 text-xs font-medium"
              />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={32}
                aria-label="Handle"
                placeholder="@handle"
                className="lg-input h-10 w-full px-3 font-mono-tabular text-xs font-bold"
              />
            </div>
          </>
        )}

        {stepExpanded && emailMode !== 'reset' && (
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              ref={passwordInputRef}
              type="password"
              name="password"
              required
              minLength={emailMode === 'signup' ? 8 : 1}
              autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
              aria-label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                emailMode === 'signup' ? 'Password (8+ characters)' : 'Password'
              }
              className="lg-input h-11 w-full pl-9 pr-3 text-sm font-medium"
            />
          </div>
        )}
      </div>

      {stepExpanded && (
        <div className="flex items-center justify-between font-mono-tabular text-[11px] font-bold uppercase text-[#475569]">
          {emailMode === 'signin' ? (
            <button
              type="button"
              onClick={() => {
                setEmailMode('reset');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="inline-flex items-center gap-1 underline decoration-2 underline-offset-4 hover:text-black"
            >
              <KeyRound className="h-3 w-3" aria-hidden="true" />
              <span>Forgot password?</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEmailMode('signin');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="underline decoration-2 underline-offset-4 hover:text-black"
            >
              Back to Sign In
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setStepExpanded(false);
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className="hover:text-black"
          >
            Back
          </button>
        </div>
      )}

      <button
        type="submit"
        disabled={isBusy}
        className="lg-btn-primary flex h-12 w-full items-center justify-center gap-2 px-4 text-xs"
      >
        {stepExpanded && emailMode === 'signup' && (
          <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>
          {busyProvider === 'email'
            ? 'Please wait…'
            : !stepExpanded
            ? 'Continue'
            : emailMode === 'signin'
            ? 'Sign In'
            : emailMode === 'signup'
            ? 'Create Account'
            : 'Send Reset Link'}
        </span>
        {busyProvider !== 'email' && (
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
      </button>
    </form>
  );
};

export const Component = AuthForm;
export default AuthForm;
