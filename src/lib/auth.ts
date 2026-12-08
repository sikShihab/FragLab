import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AuthMode,
  AuthUser,
  UserFragranceEntryRecord,
  UserProfile,
} from '../types/fragrance';

export interface AuthConfigResponse {
  mode: AuthMode;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  googleClientId: string | null;
  googleOAuthEnabled: boolean;
}

export interface AuthSessionState {
  mode: AuthMode;
  user: AuthUser | null;
  profile: UserProfile | null;
}

let cachedConfigPromise: Promise<AuthConfigResponse> | null = null;
let supabaseInstance: SupabaseClient | null = null;

const CLIENT_HEADERS = {
  'Content-Type': 'application/json',
  'X-FragranceLab-Client': '1',
};

const FALLBACK_CONFIG: AuthConfigResponse = {
  mode: 'local',
  supabaseUrl: null,
  supabaseAnonKey: null,
  googleClientId: null,
  googleOAuthEnabled: false,
};

export async function getAuthConfig(): Promise<AuthConfigResponse> {
  if (!cachedConfigPromise) {
    cachedConfigPromise = fetch('/api/auth/config')
      .then(async (res): Promise<AuthConfigResponse> => {
        if (!res.ok) return FALLBACK_CONFIG;
        const data = (await res.json()) as Partial<AuthConfigResponse>;
        const mode: AuthMode = data.mode === 'supabase' ? 'supabase' : 'local';
        return {
          mode,
          supabaseUrl: data.supabaseUrl ?? null,
          supabaseAnonKey: data.supabaseAnonKey ?? null,
          googleClientId: data.googleClientId ?? null,
          googleOAuthEnabled: Boolean(data.googleOAuthEnabled),
        };
      })
      .catch((): AuthConfigResponse => FALLBACK_CONFIG);
  }
  return cachedConfigPromise;
}

async function getSupabaseClient(): Promise<SupabaseClient | null> {
  const cfg = await getAuthConfig();
  if (cfg.mode !== 'supabase' || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
    return null;
  }
  if (!supabaseInstance) {
    supabaseInstance = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return supabaseInstance;
}

function mapSupabaseProfile(
  row: Record<string, unknown> | null,
  user: AuthUser
): UserProfile {
  if (!row) {
    return {
      id: user.id,
      email: user.email,
      phone: user.phone ?? null,
      username: null,
      displayName: user.email.split('@')[0] || 'Member',
      bio: null,
      preferredClimate: null,
      favoriteFamilies: [],
      avatarUrl: null,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    id: String(row.id || user.id),
    email: user.email,
    phone: row.phone ? String(row.phone) : user.phone ?? null,
    username: row.username ? String(row.username) : null,
    displayName: row.display_name ? String(row.display_name) : null,
    bio: row.bio ? String(row.bio) : null,
    preferredClimate: row.preferred_climate ? String(row.preferred_climate) : null,
    favoriteFamilies: Array.isArray(row.favorite_families)
      ? row.favorite_families.map(String)
      : [],
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    updatedAt: row.updated_at ? String(row.updated_at) : new Date().toISOString(),
  };
}

function mapSupabaseEntry(row: Record<string, unknown>): UserFragranceEntryRecord {
  const rawFormat = String(row.format || 'Full Bottle');
  const format: UserFragranceEntryRecord['format'] =
    rawFormat === 'Decant' || rawFormat === 'Sample' ? rawFormat : 'Full Bottle';
  const rawCategory = String(row.category || 'owned');
  const category: UserFragranceEntryRecord['category'] =
    rawCategory === 'decant' || rawCategory === 'wishlist' ? rawCategory : 'owned';

  return {
    id: row.id ? String(row.id) : undefined,
    userId: String(row.user_id),
    fragranceId: String(row.fragrance_id),
    category,
    format,
    shelfName: row.shelf_name ? String(row.shelf_name) : 'Signature Tier',
    batchCode: row.batch_code ? String(row.batch_code) : null,
    wearNotes: row.wear_notes ? String(row.wear_notes) : null,
    personalRating:
      row.personal_rating !== null && row.personal_rating !== undefined
        ? Number(row.personal_rating)
        : null,
    wearCount: Number(row.wear_count || 0),
    wearLog: Array.isArray(row.wear_log) ? row.wear_log.map(String) : [],
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function initAuthSession(): Promise<AuthSessionState> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) return { mode: 'local', user: null, profile: null };
    const { data } = await supabase.auth.getSession();
    const sUser = data.session?.user;
    if (!sUser || !sUser.email) {
      return { mode: 'supabase', user: null, profile: null };
    }
    const user: AuthUser = { id: sUser.id, email: sUser.email };
    const profile = await fetchUserProfile(user);
    return { mode: 'supabase', user, profile };
  }

  const res = await fetch('/api/auth/session');
  if (!res.ok) {
    return { mode: 'local', user: null, profile: null };
  }
  const data = (await res.json()) as {
    user: AuthUser | null;
    profile: UserProfile | null;
  };
  return {
    mode: 'local',
    user: data.user || null,
    profile: data.profile || null,
  };
}

export async function subscribeToAuthEvents(
  onRecoveryMode: () => void,
  onSignedOutExternally: () => void
): Promise<() => void> {
  const supabase = await getSupabaseClient();
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      onRecoveryMode();
    } else if (event === 'SIGNED_OUT') {
      onSignedOutExternally();
    }
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

export async function signInWithEmail(
  identifier: string,
  password: string
): Promise<{ user: AuthUser; profile: UserProfile | null }> {
  const trimmed = identifier.trim();
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Authentication service unavailable.');
    const creds = trimmed.includes('@')
      ? { email: trimmed, password }
      : { phone: trimmed, password };
    const { data, error } = await supabase.auth.signInWithPassword(creds);
    if (error || !data.user) {
      throw new Error(error?.message || 'Unable to sign in.');
    }
    const user: AuthUser = {
      id: data.user.id,
      email: data.user.email || trimmed,
      phone: data.user.phone ?? null,
    };
    const profile = await fetchUserProfile(user);
    return { user, profile };
  }

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: CLIENT_HEADERS,
    body: JSON.stringify({ identifier: trimmed, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to sign in.');
  }
  return { user: data.user as AuthUser, profile: (data.profile as UserProfile) || null };
}

function isTrustedOAuthOrigin(origin: string): boolean {
  if (origin === window.location.origin) return true;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
  } catch {
    return false;
  }
}

async function signInWithGoogleCredentialToken(
  credential: string
): Promise<{ user: AuthUser; profile: UserProfile | null }> {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: CLIENT_HEADERS,
    body: JSON.stringify({ credential }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to complete Google sign-in.');
  }
  return {
    user: data.user as AuthUser,
    profile: (data.profile as UserProfile) || null,
  };
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required.'));
  const existing = (window as unknown as { google?: { accounts?: { id?: unknown } } }).google?.accounts?.id;
  if (existing) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const scriptId = 'fragrancelab-gsi-script';
    const prior = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (prior) {
      prior.addEventListener('load', () => resolve(), { once: true });
      prior.addEventListener('error', () => reject(new Error('Unable to load Google Identity script.')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.id = scriptId;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Unable to load Google Sign-In script.'));
    document.head.appendChild(script);
  });
}

export async function signInWithGoogle(): Promise<{
  user: AuthUser | null;
  profile: UserProfile | null;
  redirected?: boolean;
}> {
  const cfg = await getAuthConfig();

  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Authentication service unavailable.');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      throw new Error(error.message || 'Unable to launch Google sign-in.');
    }
    if (data?.url && window.top !== window.self) {
      window.open(data.url, 'fragrancelab_supabase_google', 'width=540,height=660');
    }
    return { user: null, profile: null, redirected: true };
  }

  if (cfg.googleOAuthEnabled) {
    // Open blank popup synchronously from user gesture to prevent popup blocking
    const popup = window.open(
      'about:blank',
      'fragrancelab_google_oauth',
      'width=540,height=660,menubar=no,toolbar=no'
    );
    if (!popup) {
      throw new Error('Popup was blocked by your browser. Allow popups for this site and try again.');
    }

    try {
      const urlRes = await fetch(
        `/api/auth/google/url?origin=${encodeURIComponent(window.location.origin)}`
      );
      const urlData = (await urlRes.json()) as { url?: string; error?: string };
      if (!urlRes.ok || !urlData.url) {
        popup.close();
        throw new Error(urlData.error || 'Unable to initialize Google Sign-In.');
      }
      popup.location.href = urlData.url;
    } catch (err) {
      try {
        popup.close();
      } catch {
        // ignore close failure
      }
      throw err;
    }

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        window.removeEventListener('message', onMessage);
        clearInterval(closePoll);
        clearTimeout(timeoutId);
      };

      const onMessage = (event: MessageEvent) => {
        if (!isTrustedOAuthOrigin(event.origin)) return;
        const data = event.data as { type?: string; error?: string } | null;
        if (!data) return;
        if (data.type === 'FRAGRANCELAB_GOOGLE_AUTH_SUCCESS') {
          settled = true;
          cleanup();
          resolve();
        } else if (data.type === 'FRAGRANCELAB_GOOGLE_AUTH_ERROR') {
          settled = true;
          cleanup();
          reject(new Error(data.error || 'Google sign-in failed.'));
        }
      };

      const closePoll = setInterval(() => {
        if (popup.closed && !settled) {
          settled = true;
          cleanup();
          reject(new Error('Google sign-in window was closed before completing.'));
        }
      }, 450);

      const timeoutId = setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          try {
            popup.close();
          } catch {
            // ignore
          }
          reject(new Error('Google sign-in timed out. Please try again.'));
        }
      }, 120_000);

      window.addEventListener('message', onMessage);
    });

    const session = await initAuthSession();
    if (!session.user) {
      throw new Error('Google sign-in completed, but session cookies were blocked.');
    }
    return { user: session.user, profile: session.profile };
  }

  if (cfg.googleClientId) {
    await loadGoogleIdentityScript();
    const gsi = (
      window as unknown as {
        google?: {
          accounts?: {
            id?: {
              initialize: (opts: {
                client_id: string;
                callback: (resp: { credential?: string }) => void;
              }) => void;
              prompt: (cb?: (n: { isNotDisplayed?: () => boolean; isSkippedMoment?: () => boolean }) => void) => void;
            };
          };
        };
      }
    ).google?.accounts?.id;

    if (!gsi) {
      throw new Error('Google Sign-In service failed to initialize.');
    }

    const credential = await new Promise<string>((resolve, reject) => {
      let resolved = false;
      gsi.initialize({
        client_id: cfg.googleClientId!,
        callback: (resp) => {
          if (resolved) return;
          resolved = true;
          if (resp.credential) resolve(resp.credential);
          else reject(new Error('Google did not return a sign-in credential.'));
        },
      });
      gsi.prompt((notification) => {
        if (resolved) return;
        if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.()) {
          resolved = true;
          reject(
            new Error(
              'Google Sign-In prompt was dismissed. Please try again or sign in with email.'
            )
          );
        }
      });
    });

    return signInWithGoogleCredentialToken(credential);
  }

  throw new Error(
    'Google Sign-In is currently unavailable. Sign in with email or phone below.'
  );
}

export async function signUpWithEmail(params: {
  email?: string;
  phone?: string;
  password: string;
  displayName?: string;
  username?: string;
}): Promise<{
  user: AuthUser | null;
  profile: UserProfile | null;
  needsEmailConfirmation: boolean;
}> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Authentication service unavailable.');
    const emailVal = params.email?.trim() || '';
    const phoneVal = params.phone?.trim() || '';
    if (!emailVal && !phoneVal) {
      throw new Error('Provide an email address or phone number.');
    }
    const signUpPayload = emailVal
      ? {
          email: emailVal,
          password: params.password,
          options: {
            data: {
              display_name: params.displayName?.trim() || undefined,
              username: params.username?.trim().toLowerCase() || undefined,
              phone: phoneVal || undefined,
            },
          },
        }
      : {
          phone: phoneVal,
          password: params.password,
          options: {
            data: {
              display_name: params.displayName?.trim() || undefined,
              username: params.username?.trim().toLowerCase() || undefined,
            },
          },
        };
    const { data, error } = await supabase.auth.signUp(signUpPayload);
    if (error) {
      throw new Error(error.message || 'Unable to create account.');
    }
    if (!data.session || !data.user) {
      return { user: null, profile: null, needsEmailConfirmation: true };
    }
    const user: AuthUser = {
      id: data.user.id,
      email: data.user.email || phoneVal,
      phone: data.user.phone || phoneVal || null,
    };
    let profile = await fetchUserProfile(user);
    if (params.displayName?.trim() || params.username?.trim() || phoneVal) {
      profile = await saveUserProfile(user, {
        displayName: params.displayName?.trim() || null,
        username: params.username?.trim().toLowerCase() || null,
        phone: phoneVal || null,
      }).catch(() => profile);
    }
    return { user, profile, needsEmailConfirmation: false };
  }

  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: CLIENT_HEADERS,
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to create account.');
  }
  return {
    user: data.user as AuthUser,
    profile: (data.profile as UserProfile) || null,
    needsEmailConfirmation: false,
  };
}

export async function requestPasswordReset(email: string): Promise<{ supported: boolean; message: string }> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Authentication service unavailable.');
    const redirectTo = `${window.location.origin}/?view=account&recovery=1`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) {
      throw new Error(error.message || 'Unable to send reset email.');
    }
    return {
      supported: true,
      message: 'Check your inbox for a secure password reset link.',
    };
  }

  return {
    supported: false,
    message:
      'Update your password anytime from your Account page while signed in.',
  };
}

export async function updateAccountPassword(params: {
  currentPassword?: string;
  newPassword: string;
}): Promise<void> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Authentication service unavailable.');
    const { error } = await supabase.auth.updateUser({ password: params.newPassword });
    if (error) throw new Error(error.message || 'Unable to update password.');
    return;
  }

  const res = await fetch('/api/auth/change-password', {
    method: 'POST',
    headers: CLIENT_HEADERS,
    body: JSON.stringify({
      currentPassword: params.currentPassword || '',
      newPassword: params.newPassword,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to update password.');
  }
}

export async function signOutAccount(): Promise<void> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    return;
  }

  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: CLIENT_HEADERS,
  });
}

export async function fetchUserProfile(user: AuthUser): Promise<UserProfile | null> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (error) return null;
    return mapSupabaseProfile(data as Record<string, unknown> | null, user);
  }

  const res = await fetch('/api/user/profile');
  if (!res.ok) return null;
  const data = (await res.json()) as { profile: UserProfile | null };
  return data.profile || null;
}

export async function saveUserProfile(
  user: AuthUser,
  patch: Partial<
    Pick<
      UserProfile,
      'phone' | 'username' | 'displayName' | 'bio' | 'preferredClimate' | 'favoriteFamilies' | 'avatarUrl'
    >
  >
): Promise<UserProfile | null> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Profile service unavailable.');

    const payload: Record<string, unknown> = { id: user.id };
    if (patch.phone !== undefined) payload.phone = patch.phone;
    if (patch.username !== undefined) payload.username = patch.username;
    if (patch.displayName !== undefined) payload.display_name = patch.displayName;
    if (patch.bio !== undefined) payload.bio = patch.bio;
    if (patch.preferredClimate !== undefined) payload.preferred_climate = patch.preferredClimate;
    if (patch.favoriteFamilies !== undefined) payload.favorite_families = patch.favoriteFamilies;
    if (patch.avatarUrl !== undefined) payload.avatar_url = patch.avatarUrl;

    const { data, error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message || 'Unable to update profile.');
    }
    return mapSupabaseProfile(data as Record<string, unknown>, user);
  }

  const res = await fetch('/api/user/profile', {
    method: 'PUT',
    headers: CLIENT_HEADERS,
    body: JSON.stringify(patch),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to update profile.');
  }
  return (data.profile as UserProfile) || null;
}

export async function fetchUserEntries(userId: string): Promise<UserFragranceEntryRecord[]> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('user_fragrance_entries')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (error) {
      throw new Error(error.message || 'Failed to load collection entries.');
    }
    return (data || []).map((row) => mapSupabaseEntry(row as Record<string, unknown>));
  }

  const res = await fetch('/api/user/entries');
  if (!res.ok) {
    throw new Error('Failed to load collection entries.');
  }
  const data = (await res.json()) as { entries?: UserFragranceEntryRecord[] };
  return data.entries || [];
}

export async function upsertUserEntries(
  userId: string,
  entries: Array<Omit<UserFragranceEntryRecord, 'id' | 'userId' | 'updatedAt'>>
): Promise<void> {
  if (entries.length === 0) return;
  const cfg = await getAuthConfig();

  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) return;
    const rows = entries.map((e) => ({
      user_id: userId,
      fragrance_id: e.fragranceId,
      category: e.category,
      format: e.format,
      shelf_name: e.shelfName,
      batch_code: e.batchCode,
      wear_notes: e.wearNotes,
      personal_rating: e.personalRating,
      wear_count: e.wearCount,
      wear_log: e.wearLog,
      created_at: e.createdAt,
    }));
    const { error } = await supabase
      .from('user_fragrance_entries')
      .upsert(rows, { onConflict: 'user_id,fragrance_id,category' });
    if (error) {
      throw new Error(error.message || 'Failed to save entry.');
    }
    return;
  }

  const res = await fetch('/api/user/entries', {
    method: 'PUT',
    headers: CLIENT_HEADERS,
    body: JSON.stringify({ entries }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to save entry.');
  }
}

export async function deleteUserEntry(
  userId: string,
  fragranceId: string,
  category?: 'owned' | 'decant' | 'wishlist'
): Promise<void> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) return;
    let query = supabase
      .from('user_fragrance_entries')
      .delete()
      .eq('user_id', userId)
      .eq('fragrance_id', fragranceId);
    if (category) {
      query = query.eq('category', category);
    }
    const { error } = await query;
    if (error) {
      throw new Error(error.message || 'Failed to remove entry.');
    }
    return;
  }

  const res = await fetch('/api/user/entries', {
    method: 'DELETE',
    headers: CLIENT_HEADERS,
    body: JSON.stringify({ fragranceId, category }),
  });
  if (!res.ok) {
    throw new Error('Failed to remove entry.');
  }
}
