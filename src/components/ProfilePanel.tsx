import { Check, KeyRound, LogOut, Phone, Save } from 'lucide-react';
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
        | 'phone'
        | 'username'
        | 'displayName'
        | 'bio'
        | 'preferredClimate'
        | 'favoriteFamilies'
        | 'avatarUrl'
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

function getInitials(displayName: string | null | undefined, fallback: string): string {
  const source = (displayName || fallback).trim();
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
  const [phone, setPhone] = useState(profile?.phone || user.phone || '');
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
    setPhone(profile?.phone || user.phone || '');
    setBio(profile?.bio || '');
    setPreferredClimate(profile?.preferredClimate || 'All-Season Rotation');
    setFavoriteFamilies(profile?.favoriteFamilies || []);
    setAvatarUrl(profile?.avatarUrl || '');
  }, [profile, user.phone]);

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
        phone: phone.trim() || null,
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

  const isPhoneOnlyEmail = user.email.endsWith('@phone.fraglab.local');
  const visibleContact = isPhoneOnlyEmail ? phone || user.phone || 'Phone Member' : user.email;
  const validAvatar = avatarUrl.trim() && isSafeExternalUrl(avatarUrl.trim()) ? avatarUrl.trim() : null;

  return (
    <div className="lg-panel space-y-8 p-6 text-black sm:p-8">
      <div className="flex flex-col justify-between gap-6 border-b-4 border-black pb-7 sm:flex-row sm:items-end">
        <div className="flex items-center gap-4">
          {validAvatar ? (
            <img
              src={validAvatar}
              alt={displayName || visibleContact}
              referrerPolicy="no-referrer"
              className="h-16 w-16 shrink-0 rounded-[8px] border-4 border-black object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] border-4 border-black bg-[#CCFF00] font-display text-2xl font-normal text-black shadow-[4px_4px_0_0_#000]">
              {getInitials(displayName || profile?.displayName, visibleContact)}
            </div>
          )}

          <div>
            <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-[#475569]">
              Member Profile
            </p>
            <h2 className="mt-1 font-display text-3xl uppercase text-black sm:text-4xl">
              {displayName || profile?.displayName || visibleContact}
            </h2>
            <p className="mt-1 font-mono-tabular text-xs font-bold text-[#475569]">
              {username ? `@${username} · ` : ''}
              {visibleContact}
              {!isPhoneOnlyEmail && (phone || user.phone) ? ` · ${phone || user.phone}` : ''}
            </p>
          </div>
        </div>

        <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-black">
          <div>
            <dt className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#475569]">
              Shelf
            </dt>
            <dd className="mt-0.5 font-mono-tabular text-lg font-bold text-black">{shelfCount}</dd>
          </div>
          <div className="h-7 w-[3px] bg-black" aria-hidden="true" />
          <div>
            <dt className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#475569]">
              Wishlist
            </dt>
            <dd className="mt-0.5 font-mono-tabular text-lg font-bold text-black">{wishlistCount}</dd>
          </div>
          <div className="h-7 w-[3px] bg-black" aria-hidden="true" />
          <div>
            <dt className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#475569]">
              Wears
            </dt>
            <dd className="mt-0.5 rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-lg font-bold text-black">
              {totalWears}
            </dd>
          </div>
        </dl>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
            Display Name
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              placeholder="Your display name"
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
              placeholder="letters, numbers, _, ."
              className="lg-input mt-1.5 h-10 w-full px-3 font-mono-tabular text-xs font-bold"
            />
          </label>

          <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
            Phone Number
            <div className="relative mt-1.5">
              <Phone
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                aria-hidden="true"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={24}
                placeholder="+1 555 234 5678"
                className="lg-input h-10 w-full pl-9 pr-3 font-mono-tabular text-xs font-bold"
              />
            </div>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
            Preferred Wearing Climate
            <select
              value={preferredClimate}
              onChange={(e) => setPreferredClimate(e.target.value)}
              className="lg-input mt-1.5 h-10 w-full px-3 text-xs font-medium"
            >
              {CLIMATE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
            Portrait Image URL
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="lg-input mt-1.5 h-10 w-full px-3 text-xs font-medium"
            />
          </label>
        </div>

        <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
          Tasting Notes &amp; Preferences
          <textarea
            rows={3}
            maxLength={320}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe preferred notes, concentrations, or climates..."
            className="lg-input mt-1.5 w-full p-3 text-xs font-medium leading-relaxed"
          />
        </label>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-[11px] font-bold uppercase text-black">
              Preferred Families
            </span>
            <span className="font-mono-tabular text-[11px] font-bold text-[#475569]">
              {favoriteFamilies.length} / 6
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
                  className={`lg-pill inline-flex min-h-[36px] items-center gap-1.5 px-3.5 text-xs ${
                    selected ? 'lg-pill-active' : 'lg-pill-idle'
                  }`}
                >
                  {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                  <span>{fam}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-4 border-t-4 border-black pt-5">
          <button
            type="submit"
            disabled={saving}
            className="lg-btn-primary inline-flex min-h-[42px] items-center gap-2 px-5 text-xs disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Save Profile'}</span>
          </button>
        </div>
      </form>

      <div className="border-t-4 border-black pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setPasswordOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase underline decoration-2 underline-offset-4 hover:text-[#475569]"
          >
            <KeyRound className="h-3.5 w-3.5 text-black" aria-hidden="true" />
            <span>{passwordOpen ? 'Hide Password Form' : 'Change Password'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSignOut()}
            className="lg-btn inline-flex min-h-[40px] items-center gap-2 px-4 text-xs"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        {passwordOpen && (
          <form
            onSubmit={handlePasswordSubmit}
            className="mt-4 grid grid-cols-1 gap-3 rounded-[8px] border-4 border-black bg-white p-4 sm:grid-cols-3 sm:items-end"
          >
            {authMode === 'local' && (
              <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
                Current Password
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="lg-input mt-1 h-10 w-full px-2.5 text-xs"
                />
              </label>
            )}
            <label className="block font-mono-tabular text-[11px] font-bold uppercase text-black">
              New Password (8+ chars)
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className="lg-input mt-1 h-10 w-full px-2.5 text-xs"
              />
            </label>
            <button
              type="submit"
              disabled={changingPassword}
              className="lg-btn-primary inline-flex h-10 items-center justify-center px-4 text-xs disabled:opacity-50"
            >
              {changingPassword ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
