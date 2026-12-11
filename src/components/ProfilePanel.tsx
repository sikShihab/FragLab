import { Camera, Check, KeyRound, LogOut, Phone, Save, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { isSafeAvatarUrl, isSafeExternalUrl } from '../lib/api';
import { checkUsernameAvailability, updateAccountPassword } from '../lib/auth';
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

const ALLOWED_AVATAR_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_AVATAR_DATA_URL_LENGTH = 250_000;

function encodeAvatarCanvas(canvas: HTMLCanvasElement, quality: number): string {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

async function compressAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Choose a PNG, JPEG, WebP, or GIF image file.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Selected image must be 10 MB or smaller.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to read the selected image file.'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('Selected image has invalid dimensions.');
    }

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to process image in this browser.');
    }

    const cropSide = Math.min(width, height);
    const sx = Math.floor((width - cropSide) / 2);
    const sy = Math.floor((height - cropSide) / 2);
    ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);

    for (const quality of [0.86, 0.72, 0.58, 0.42]) {
      const encoded = encodeAvatarCanvas(canvas, quality);
      if (encoded.length <= MAX_AVATAR_DATA_URL_LENGTH) {
        return encoded;
      }
    }
    throw new Error('Compressed image is still too large. Please pick a smaller image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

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
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [profileErrors, setProfileErrors] = useState<{ username?: string; avatarUrl?: string }>({});
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || '');
    setUsername(profile?.username || '');
    setPhone(profile?.phone || user.phone || '');
    setBio(profile?.bio || '');
    setPreferredClimate(profile?.preferredClimate || 'All-Season Rotation');
    setFavoriteFamilies(profile?.favoriteFamilies || []);
    setAvatarUrl(profile?.avatarUrl || '');
    setAvatarImgFailed(false);
  }, [profile, user.phone]);

  useEffect(() => {
    setAvatarImgFailed(false);
  }, [avatarUrl]);

  const toggleFamily = (family: string) => {
    setFavoriteFamilies((prev) =>
      prev.includes(family)
        ? prev.filter((f) => f !== family)
        : prev.length >= 6
        ? [...prev.slice(1), family]
        : [...prev, family]
    );
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingPhoto(true);
    setProfileErrors((prev) => ({ ...prev, avatarUrl: undefined }));
    try {
      const encodedAvatar = await compressAvatarFile(file);
      setAvatarUrl(encodedAvatar);
      await onSaveProfile({ avatarUrl: encodedAvatar });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update profile photo.';
      setProfileErrors((prev) => ({ ...prev, avatarUrl: msg }));
      toast.error(msg);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    setProfileErrors((prev) => ({ ...prev, avatarUrl: undefined }));
    try {
      setAvatarUrl('');
      await onSaveProfile({ avatarUrl: null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to remove profile photo.';
      toast.error(msg);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUsernameBlur = async () => {
    const trimmed = username.trim().toLowerCase();
    if (!trimmed) return;
    if (!/^[a-z0-9_.-]{2,32}$/.test(trimmed)) {
      setProfileErrors((p) => ({
        ...p,
        username: 'Use 2–32 letters, numbers, underscores, dots, or hyphens.',
      }));
      return;
    }
    if (profile?.username?.toLowerCase() === trimmed) return;
    const available = await checkUsernameAvailability(trimmed).catch(() => true);
    if (!available) {
      setProfileErrors((p) => ({
        ...p,
        username: 'That username is already taken. Choose another handle.',
      }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { username?: string; avatarUrl?: string } = {};
    const trimmedAvatar = avatarUrl.trim();
    const trimmedUsername = username.trim().toLowerCase();

    if (trimmedUsername && !/^[a-z0-9_.-]{2,32}$/.test(trimmedUsername)) {
      errs.username = 'Use 2–32 letters, numbers, underscores, dots, or hyphens.';
    }
    if (trimmedAvatar && !isSafeAvatarUrl(trimmedAvatar)) {
      errs.avatarUrl = 'Profile image must be a valid https:// URL or uploaded photo.';
    }

    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }

    setProfileErrors({});
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || null,
        username: trimmedUsername || null,
        phone: phone.trim() || null,
        bio: bio.trim() || null,
        preferredClimate: preferredClimate || null,
        favoriteFamilies,
        avatarUrl: trimmedAvatar || null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save profile.';
      const lower = msg.toLowerCase();
      if (lower.includes('username') || lower.includes('handle')) {
        setProfileErrors((prev) => ({ ...prev, username: msg }));
      } else if (lower.includes('image') || lower.includes('avatar')) {
        setProfileErrors((prev) => ({ ...prev, avatarUrl: msg }));
      }
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    setPasswordError(null);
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
      setPasswordError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const isPhoneOnlyEmail = user.email.endsWith('@phone.fraglab.local');
  const visibleContact = isPhoneOnlyEmail ? phone || user.phone || 'Phone Member' : user.email;
  const trimmedAvatarValue = avatarUrl.trim();
  const validAvatar =
    !avatarImgFailed && trimmedAvatarValue && isSafeAvatarUrl(trimmedAvatarValue)
      ? trimmedAvatarValue
      : null;
  const isUploadedDataAvatar = trimmedAvatarValue.startsWith('data:image/');

  return (
    <div className="lg-panel space-y-5 p-4 text-black sm:space-y-8 sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b-2 border-black pb-4 sm:flex-row sm:items-end sm:gap-6 sm:border-b-4 sm:pb-7">
        <div className="flex items-start gap-3 sm:items-center sm:gap-4">
          <div className="relative shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handlePhotoFileChange}
              className="sr-only"
              aria-label="Upload profile photo"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              title="Change profile photo"
              className="group relative block h-14 w-14 overflow-hidden rounded-[6px] border-2 border-black bg-[#CCFF00] shadow-[2px_2px_0_0_#000] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:opacity-60 sm:h-16 sm:w-16 sm:rounded-[8px] sm:border-4 sm:shadow-[4px_4px_0_0_#000]"
            >
              {validAvatar ? (
                <img
                  src={validAvatar}
                  alt={displayName || visibleContact}
                  width={64}
                  height={64}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-display text-xl font-normal text-black sm:text-2xl">
                  {getInitials(displayName || profile?.displayName, visibleContact)}
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-black/75 py-0.5 text-white opacity-90 transition-opacity group-hover:opacity-100">
                <Camera className="h-3 w-3" aria-hidden="true" />
              </span>
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.16em] text-[#475569] sm:text-[11px]">
              Member Profile
            </p>
            <h2 className="mt-0.5 truncate font-display text-2xl uppercase leading-none text-black sm:mt-1 sm:text-4xl">
              {displayName || profile?.displayName || (username ? `@${username}` : visibleContact)}
            </h2>
            <p className="mt-1 break-all font-mono-tabular text-[11px] font-normal text-[#475569] sm:text-xs">
              {username ? `@${username} · ` : ''}
              {visibleContact}
              {!isPhoneOnlyEmail && (phone || user.phone) ? ` · ${phone || user.phone}` : ''}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="lg-btn inline-flex h-7 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50 sm:h-8 sm:px-3 sm:text-[11px]"
              >
                <Camera className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{uploadingPhoto ? 'Uploading…' : 'Change Photo'}</span>
              </button>
              {validAvatar && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handleRemovePhoto}
                  className="inline-flex h-7 items-center gap-1 rounded-[4px] border-2 border-black bg-white px-2 font-mono-tabular text-[10px] font-bold uppercase text-black hover:bg-black hover:text-white disabled:opacity-50 sm:h-8 sm:px-2.5 sm:text-[11px]"
                >
                  <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-3 divide-x-2 divide-black overflow-hidden rounded-[6px] border-2 border-black bg-[#F8FAFC] text-xs text-black sm:flex sm:shrink-0 sm:items-center sm:gap-x-5 sm:divide-x-0 sm:border-0 sm:bg-transparent">
          <div className="px-3 py-2 text-center sm:px-0 sm:py-0 sm:text-left">
            <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
              Shelf
            </dt>
            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-black sm:text-lg">
              {shelfCount}
            </dd>
          </div>
          <div className="hidden h-7 w-[2px] bg-black sm:block" aria-hidden="true" />
          <div className="px-3 py-2 text-center sm:px-0 sm:py-0 sm:text-left">
            <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
              Wishlist
            </dt>
            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-black sm:text-lg">
              {wishlistCount}
            </dd>
          </div>
          <div className="hidden h-7 w-[2px] bg-black sm:block" aria-hidden="true" />
          <div className="bg-[#CCFF00] px-3 py-2 text-center sm:rounded-[4px] sm:border-2 sm:border-black sm:px-2.5 sm:py-1 sm:text-left">
            <dt className="font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-black">
              Wears
            </dt>
            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-black sm:text-lg">
              {totalWears}
            </dd>
          </div>
        </dl>
      </div>

      <form onSubmit={handleSave} className="space-y-4 sm:space-y-5">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 sm:gap-4">
          <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
            Display Name
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              placeholder="Your display name"
              className="lg-input mt-1 h-9 w-full px-3 text-xs font-normal text-black sm:mt-1.5 sm:h-10"
            />
          </label>

          <div>
            <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
              Handle
              <input
                type="text"
                value={username}
                aria-invalid={Boolean(profileErrors.username)}
                aria-describedby={profileErrors.username ? 'profile-username-error' : undefined}
                onBlur={handleUsernameBlur}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (profileErrors.username) {
                    setProfileErrors((p) => ({ ...p, username: undefined }));
                  }
                }}
                maxLength={32}
                placeholder="unique handle (letters, numbers, _ . -)"
                className={`lg-input mt-1 h-9 w-full px-3 font-mono-tabular text-xs font-normal text-black sm:mt-1.5 sm:h-10 ${
                  profileErrors.username ? 'border-red-600' : ''
                }`}
              />
            </label>
            {profileErrors.username && (
              <p
                id="profile-username-error"
                role="alert"
                className="mt-1 font-mono-tabular text-[11px] font-medium text-red-600"
              >
                {profileErrors.username}
              </p>
            )}
          </div>

          <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
            Phone Number
            <div className="relative mt-1 sm:mt-1.5">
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
                className="lg-input h-9 w-full pl-9 pr-3 font-mono-tabular text-xs font-normal text-black sm:h-10"
              />
            </div>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
          <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
            Preferred Wearing Climate
            <select
              value={preferredClimate}
              onChange={(e) => setPreferredClimate(e.target.value)}
              className="lg-input mt-1 h-9 w-full px-3 text-xs font-normal text-black sm:mt-1.5 sm:h-10"
            >
              {CLIMATE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <div>
            <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
              Or Portrait Image URL
              <input
                type="url"
                value={isUploadedDataAvatar ? '' : avatarUrl}
                aria-invalid={Boolean(profileErrors.avatarUrl)}
                aria-describedby={profileErrors.avatarUrl ? 'profile-avatar-error' : undefined}
                onChange={(e) => {
                  setAvatarUrl(e.target.value);
                  if (profileErrors.avatarUrl) {
                    setProfileErrors((p) => ({ ...p, avatarUrl: undefined }));
                  }
                }}
                placeholder={
                  isUploadedDataAvatar
                    ? 'Custom photo uploaded — or paste https:// URL'
                    : 'https://...'
                }
                className={`lg-input mt-1 h-9 w-full px-3 text-xs font-normal text-black sm:mt-1.5 sm:h-10 ${
                  profileErrors.avatarUrl ? 'border-red-600' : ''
                }`}
              />
            </label>
            {profileErrors.avatarUrl && (
              <p
                id="profile-avatar-error"
                role="alert"
                className="mt-1 font-mono-tabular text-[11px] font-medium text-red-600"
              >
                {profileErrors.avatarUrl}
              </p>
            )}
          </div>
        </div>

        <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
          Tasting Notes &amp; Preferences
          <textarea
            rows={3}
            maxLength={320}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe preferred notes, concentrations, or climates..."
            className="lg-input mt-1 w-full p-2.5 text-xs font-normal leading-relaxed text-black sm:mt-1.5 sm:p-3"
          />
        </label>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
              Preferred Families
            </span>
            <span className="font-mono-tabular text-[10px] font-medium text-[#475569] sm:text-[11px]">
              {favoriteFamilies.length} / 6
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5 sm:mt-2.5 sm:gap-2">
            {FAMILY_OPTIONS.map((fam) => {
              const selected = favoriteFamilies.includes(fam);
              return (
                <button
                  key={fam}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleFamily(fam)}
                  className={`lg-pill inline-flex min-h-[30px] items-center gap-1 px-2.5 text-[10px] font-medium sm:min-h-[36px] sm:gap-1.5 sm:px-3.5 sm:text-xs ${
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

        <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-black pt-4 sm:gap-4 sm:border-t-4 sm:pt-5">
          <button
            type="submit"
            disabled={saving}
            className="lg-btn-primary inline-flex min-h-[34px] items-center gap-1.5 px-3.5 text-[10px] disabled:opacity-50 sm:min-h-[42px] sm:gap-2 sm:px-5 sm:text-xs"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Save Profile'}</span>
          </button>
        </div>
      </form>

      <div className="border-t-2 border-black pt-4 sm:border-t-4 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPasswordOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-medium uppercase underline decoration-2 underline-offset-4 hover:text-[#475569] sm:text-xs"
          >
            <KeyRound className="h-3.5 w-3.5 text-black" aria-hidden="true" />
            <span>{passwordOpen ? 'Hide Password Form' : 'Change Password'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSignOut()}
            className="lg-btn inline-flex min-h-[32px] items-center gap-1.5 px-3 text-[10px] sm:min-h-[40px] sm:gap-2 sm:px-4 sm:text-xs"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        {passwordOpen && (
          <form
            onSubmit={handlePasswordSubmit}
            className="mt-4 grid grid-cols-1 gap-3 rounded-[6px] border-2 border-black bg-white p-3.5 sm:grid-cols-3 sm:items-end sm:rounded-[8px] sm:border-4 sm:p-4"
          >
            {authMode === 'local' && (
              <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
                Current Password
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="lg-input mt-1 h-9 w-full px-2.5 text-xs sm:h-10"
                />
              </label>
            )}
            <div className="sm:col-span-1">
              <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#334155] sm:text-[11px]">
                New Password (8+ chars)
                <input
                  type="password"
                  value={newPassword}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'profile-pw-error' : undefined}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  autoComplete="new-password"
                  className={`lg-input mt-1 h-9 w-full px-2.5 text-xs sm:h-10 ${
                    passwordError ? 'border-red-600' : ''
                  }`}
                />
              </label>
              {passwordError && (
                <p
                  id="profile-pw-error"
                  role="alert"
                  className="mt-1 font-mono-tabular text-[11px] font-medium text-red-600"
                >
                  {passwordError}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={changingPassword}
              className="lg-btn-primary inline-flex h-9 items-center justify-center px-3.5 text-[10px] disabled:opacity-50 sm:h-10 sm:px-4 sm:text-xs"
            >
              {changingPassword ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
