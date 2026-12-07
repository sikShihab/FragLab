import { Check, KeyRound, LogOut, Save, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { isSafeExternalUrl } from '../lib/api';
import { updateAccountPassword } from '../lib/auth';
import type { AuthMode, AuthUser, UserProfile } from '../types/fragrance';

interface ProfilePanelProps {
  user: AuthUser;
  profile: UserProfile | null;
  authMode: AuthMode;
  shelfCount: number;
  wishlistCount: number;
  totalWears: number;
  onSaveProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        'username' | 'displayName' | 'bio' | 'preferredClimate' | 'favoriteFamilies' | 'avatarUrl'
      >
    >
  ) => Promise<UserProfile | null>;
  onSignOut: () => Promise<void>;
}

const CLIMATE_OPTIONS = [
  'All-Season Rotation',
  'Warm & Humid',
  'Mild Spring & Coastal',
  'Crisp Autumn Air',
  'Cold Winter Nights',
];

const FAMILY_OPTIONS = [
  'Woody',
  'Amber & Resin',
  'Citrus',
  'Floral',
  'Fresh',
  'Aromatic',
  'Spicy',
  'Oud & Leather',
  'Gourmand',
];

function getInitials(displayName: string | null | undefined, email: string): string {
  const source = (displayName || email).trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || 'FL';
}

export function ProfilePanel({
  user,
  profile,
  authMode,
  shelfCount,
  wishlistCount,
  totalWears,
  onSaveProfile,
  onSignOut,
}: ProfilePanelProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [preferredClimate, setPreferredClimate] = useState(
    profile?.preferredClimate || 'All-Season Rotation'
  );
  const [favoriteFamilies, setFavoriteFamilies] = useState<string[]>(
    profile?.favoriteFamilies || []
  );
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [saving, setSaving] = useState(false);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName || '');
    setUsername(profile?.username || '');
    setBio(profile?.bio || '');
    setPreferredClimate(profile?.preferredClimate || 'All-Season Rotation');
    setFavoriteFamilies(profile?.favoriteFamilies || []);
    setAvatarUrl(profile?.avatarUrl || '');
  }, [profile]);

  const toggleFamily = (family: string) => {
    setFavoriteFamilies((prev) =>
      prev.includes(family)
        ? prev.filter((f) => f !== family)
        : prev.length >= 6
        ? [...prev.slice(1), family]
        : [...prev, family]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedAvatar = avatarUrl.trim();
    if (trimmedAvatar && !isSafeExternalUrl(trimmedAvatar)) {
      toast.error('Avatar URL must begin with https:// or http://.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || null,
        username: username.trim().toLowerCase() || null,
        bio: bio.trim() || null,
        preferredClimate: preferredClimate || null,
        favoriteFamilies,
        avatarUrl: trimmedAvatar || null,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    setChangingPassword(true);
    try {
      await updateAccountPassword({
        currentPassword: authMode === 'local' ? currentPassword : '',
        newPassword,
      });
      toast.success('Password updated');
      setCurrentPassword('');
      setNewPassword('');
      setPasswordOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const validAvatar = avatarUrl.trim() && isSafeExternalUrl(avatarUrl.trim()) ? avatarUrl.trim() : null;

  return (
    <div className="space-y-8 text-[var(--text-primary)]">
      {/* Identity Header & Metrics */}
      <div className="flex flex-col justify-between gap-6 border-b border-[var(--border-hairline)] pb-7 sm:flex-row sm:items-end">
        <div className="flex items-center gap-4">
          {validAvatar ? (
            <img
              src={validAvatar}
              alt={displayName || user.email}
              referrerPolicy="no-referrer"
              className="h-16 w-16 shrink-0 rounded-2xl border border-[var(--border-hairline)] object-cover"
            />
          ) : (
            <div className="lg-panel flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl font-display text-2xl font-semibold text-[var(--accent-primary)]">
              {getInitials(displayName || profile?.displayName, user.email)}
            </div>
          )}

          <div>
            <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Collector Dossier · Persistent Account
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[var(--text-primary)]">
              {displayName || profile?.displayName || user.email.split('@')[0]}
            </h2>
            <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
              {username ? `@${username} · ` : ''}
              {user.email}
            </p>
          </div>
        </div>

        <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--text-secondary)]">
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">On Shelf</dt>
            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)]">
              {shelfCount}
            </dd>
          </div>
          <div className="h-6 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Wishlist</dt>
            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)]">
              {wishlistCount}
            </dd>
          </div>
          <div className="h-6 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Wears</dt>
            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--accent-primary)]">
              {totalWears}
            </dd>
          </div>
        </dl>
      </div>

      {/* Editable Collector Profile Form */}
      <form onSubmit={handleSave} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-xs text-[var(--text-secondary)]">
            Display Name
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              placeholder="Your name or atelier pseudonym"
              className="lg-input mt-1.5 h-10 w-full px-3 text-xs"
            />
          </label>

          <label className="block text-xs text-[var(--text-secondary)]">
            Username Handle
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={32}
              placeholder="letters, numbers, _, ., -"
              className="lg-input mt-1.5 h-10 w-full px-3 font-mono-tabular text-xs"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-xs text-[var(--text-secondary)]">
            Preferred Wearing Climate
            <select
              value={preferredClimate}
              onChange={(e) => setPreferredClimate(e.target.value)}
              className="lg-input mt-1.5 h-10 w-full px-3 text-xs"
            >
              {CLIMATE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs text-[var(--text-secondary)]">
            Portrait Image URL (optional)
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="lg-input mt-1.5 h-10 w-full px-3 text-xs"
            />
          </label>
        </div>

        <label className="block text-xs text-[var(--text-secondary)]">
          Olfactory Bio &amp; Tasting Notes
          <textarea
            rows={3}
            maxLength={320}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe what draws you to dry woods, resins, or crisp florals..."
            className="lg-input mt-1.5 w-full p-3 text-xs leading-relaxed"
          />
        </label>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs text-[var(--text-secondary)]">Preferred Olfactory Families</span>
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {favoriteFamilies.length} / 6 selected
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {FAMILY_OPTIONS.map((fam) => {
              const selected = favoriteFamilies.includes(fam);
              return (
                <button
                  key={fam}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleFamily(fam)}
                  className={`lg-pill inline-flex min-h-[34px] items-center gap-1.5 px-3.5 text-xs font-medium ${
                    selected
                      ? 'lg-btn-primary'
                      : 'lg-pill-idle'
                  }`}
                >
                  {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                  <span>{fam}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-5">
          <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#6C8070]" aria-hidden="true" />
            <span>
              Your shelf bottles, decants, batch notes, and wishlist remain stored in your account across sign-outs.
            </span>
          </p>

          <button
            type="submit"
            disabled={saving}
            className="lg-btn-primary inline-flex min-h-[40px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.12em] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Save Profile'}</span>
          </button>
        </div>
      </form>

      {/* Security & Sign Out Row */}
      <div className="border-t border-[var(--border-hairline)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setPasswordOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] underline decoration-[var(--border-hairline-strong)] underline-offset-4 hover:text-[var(--accent-primary)]"
          >
            <KeyRound className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{passwordOpen ? 'Hide Password Form' : 'Change Password'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSignOut()}
            className="lg-btn inline-flex min-h-[38px] items-center gap-2 px-4 text-xs font-semibold"
          >
            <LogOut className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        {passwordOpen && (
          <form
            onSubmit={handlePasswordSubmit}
            className="lg-panel mt-4 grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-3 sm:items-end"
          >
            {authMode === 'local' && (
              <label className="block text-xs text-[var(--text-secondary)]">
                Current Password
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="lg-input mt-1 h-9 w-full px-2.5 text-xs"
                />
              </label>
            )}
            <label className="block text-xs text-[var(--text-secondary)]">
              New Password (8+ chars)
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className="lg-input mt-1 h-9 w-full px-2.5 text-xs"
              />
            </label>
            <button
              type="submit"
              disabled={changingPassword}
              className="lg-btn-primary inline-flex h-9 items-center justify-center px-4 text-xs font-semibold disabled:opacity-50"
            >
              {changingPassword ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
