import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import {
  requestPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/auth';
import type { AuthMode, AuthUser, UserProfile } from '../types/fragrance';
import { AuthForm, type AuthFormEmailPayload } from './ui/auth-form';

interface LoginViewProps {
  authMode?: AuthMode;
  onAuthenticated: (user: AuthUser, profile: UserProfile | null) => Promise<void>;
  onContinueAsGuest?: () => void;
}

export function LoginView({
  onAuthenticated,
  onContinueAsGuest,
}: LoginViewProps) {
  const handleGoogleSignIn = async () => {
    const res = await signInWithGoogle();
    if (res.redirected) {
      toast('Complete Google sign-in in the opened window');
      return;
    }
    if (res.user) {
      await onAuthenticated(res.user, res.profile);
      toast.success(
        `Signed in with Google as ${res.profile?.displayName || res.user.phone || res.user.email}`
      );
    }
  };

  const handleEmailSubmit = async (payload: AuthFormEmailPayload): Promise<string | void> => {
    if (payload.mode === 'signin') {
      const res = await signInWithEmail(payload.email, payload.password);
      await onAuthenticated(res.user, res.profile);
      const label =
        res.profile?.displayName ||
        (res.user.email.endsWith('@phone.fraglab.local') ? res.user.phone : res.user.email) ||
        res.user.email;
      toast.success(`Signed in as ${label}`);
      return;
    }
    if (payload.mode === 'signup') {
      const res = await signUpWithEmail({
        email: payload.email,
        phone: payload.phone,
        password: payload.password,
        displayName: payload.displayName,
        username: payload.username,
      });
      if (res.needsEmailConfirmation) {
        return 'Check your inbox to confirm your email address, then sign in.';
      }
      if (res.user) {
        await onAuthenticated(res.user, res.profile);
        toast.success('Signed in — your shelf is ready');
      }
      return;
    }
    const resetRes = await requestPasswordReset(payload.email);
    return resetRes.message;
  };

  return (
    <section
      aria-label="Sign In"
      className="flex min-h-[100dvh] w-full flex-col justify-between bg-[#121212] px-4 py-6 text-white sm:px-8 sm:py-10"
    >
      <div className="mx-auto flex w-full max-w-[1180px] items-center justify-between gap-4">
        {onContinueAsGuest ? (
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="lg-btn inline-flex h-10 items-center gap-2 px-4 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>
        ) : (
          <span />
        )}
        <img
          src="/assets/aistudio/fragrancelab-horizontal-white_e4f32a71.png"
          alt="FragranceLab"
          width={467}
          height={128}
          className="h-7 w-auto object-contain sm:h-8"
        />
      </div>

      <div className="mx-auto my-auto grid w-full max-w-[1180px] grid-cols-1 items-center gap-10 py-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          <span className="inline-block -rotate-2 rounded-[4px] border-4 border-black bg-[#CCFF00] px-3.5 py-1 font-mono-tabular text-xs font-bold uppercase tracking-[0.12em] text-black shadow-[4px_4px_0_0_#000]">
            Personal Shelf &amp; Notes
          </span>

          <h1 className="mt-5 font-display text-4xl uppercase leading-[0.88] text-white [text-shadow:4px_4px_0_#000] sm:mt-6 sm:text-7xl sm:[text-shadow:6px_6px_0_#000] lg:text-[5.5rem]">
            Sign In To FragranceLab
          </h1>

          <p className="mt-5 max-w-[42ch] text-base font-medium leading-relaxed text-[#E4E4E7]">
            Keep owned bottles, decants, batch codes, wear logs, and wishlists synced across devices.
          </p>
        </div>

        <div className="flex justify-center lg:col-span-6 lg:justify-end">
          <AuthForm
            onGoogleSignIn={handleGoogleSignIn}
            onEmailSubmit={handleEmailSubmit}
          />
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1180px]" />
    </section>
  );
}
