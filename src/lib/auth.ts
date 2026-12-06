import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AuthMode,
  AuthUser,
  UserFragranceEntryRecord,
  UserProfile,
} from '../types/fragrance';

interface AuthConfigResponse {
  mode: AuthMode;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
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

export async function getAuthConfig(): Promise<AuthConfigResponse> {
  if (!cachedConfigPromise) {
    cachedConfigPromise = fetch('/api/auth/config')
      .then(async (res) => {
        if (!res.ok) {
          return { mode: 'local' as const, supabaseUrl: null, supabaseAnonKey: null };
        }
        return (await res.json()) as AuthConfigResponse;
      })
      .catch(() => ({ mode: 'local' as const, supabaseUrl: null, supabaseAnonKey: null }));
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
      username: null,
      displayName: user.email.split('@')[0] || 'Collector',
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
  email: string,
  password: string
): Promise<{ user: AuthUser; profile: UserProfile | null }> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Authentication service unavailable.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user || !data.user.email) {
      throw new Error(error?.message || 'Unable to sign in.');
    }
    const user: AuthUser = { id: data.user.id, email: data.user.email };
    const profile = await fetchUserProfile(user);
    return { user, profile };
  }

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: CLIENT_HEADERS,
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to sign in.');
  }
  return { user: data.user as AuthUser, profile: (data.profile as UserProfile) || null };
}

export async function signUpWithEmail(params: {
  email: string;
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
    const { data, error } = await supabase.auth.signUp({
      email: params.email,
      password: params.password,
      options: {
        data: {
          display_name: params.displayName?.trim() || undefined,
          username: params.username?.trim().toLowerCase() || undefined,
        },
      },
    });
    if (error) {
      throw new Error(error.message || 'Unable to create account.');
    }
    if (!data.session || !data.user || !data.user.email) {
      return { user: null, profile: null, needsEmailConfirmation: true };
    }
    const user: AuthUser = { id: data.user.id, email: data.user.email };
    let profile = await fetchUserProfile(user);
    if (params.displayName?.trim() || params.username?.trim()) {
      profile = await saveUserProfile(user, {
        displayName: params.displayName?.trim() || null,
        username: params.username?.trim().toLowerCase() || null,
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
      'Self-service email reset is active when Supabase Auth is connected. When signed in locally, you can update your password anytime from your Account & Profile panel.',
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
      'username' | 'displayName' | 'bio' | 'preferredClimate' | 'favoriteFamilies' | 'avatarUrl'
    >
  >
): Promise<UserProfile | null> {
  const cfg = await getAuthConfig();
  if (cfg.mode === 'supabase') {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Profile service unavailable.');

    const payload: Record<string, unknown> = { id: user.id };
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
