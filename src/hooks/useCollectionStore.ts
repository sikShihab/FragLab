import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { fetchFragrancesBatch } from '../lib/api';
import {
  deleteUserEntry,
  fetchUserEntries,
  fetchUserProfile,
  initAuthSession,
  saveUserProfile,
  signOutAccount,
  subscribeToAuthEvents,
  upsertUserEntries,
} from '../lib/auth';
import type {
  AuthMode,
  AuthUser,
  Fragrance,
  NextBuyPriority,
  ShelfEntry,
  UserFragranceEntryRecord,
  UserProfile,
  WishlistEntry,
} from '../types/fragrance';

const WISHLIST_KEY = 'fragrancelab_wishlist_v1';
const SHELF_KEY = 'fragrancelab_shelf_v1';
const COMPARE_KEY = 'fragrancelab_compare_v1';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage access issues
  }
}

function clearGuestStorage(): void {
  try {
    window.localStorage.removeItem(WISHLIST_KEY);
    window.localStorage.removeItem(SHELF_KEY);
    window.localStorage.removeItem(COMPARE_KEY);
  } catch {
    // ignore storage access issues
  }
}

function shelfCategoryForFormat(format: ShelfEntry['format']): 'owned' | 'decant' {
  return format === 'Full Bottle' ? 'owned' : 'decant';
}

function shelfEntryToRecord(
  entry: ShelfEntry
): Omit<UserFragranceEntryRecord, 'id' | 'userId' | 'updatedAt'> {
  const combinedNotes = entry.wearNotes ?? entry.occasion ?? '';
  return {
    fragranceId: entry.fragrance.id,
    category: shelfCategoryForFormat(entry.format),
    format: entry.format,
    shelfName: entry.shelfName?.trim() || 'Signature Tier',
    batchCode: entry.batchCode?.trim() || null,
    wearNotes: combinedNotes.trim() || null,
    personalRating: entry.personalRating,
    wearCount: entry.wearCount || 0,
    wearLog: Array.isArray(entry.wearLog) ? entry.wearLog.slice(0, 30) : [],
    createdAt: entry.addedAt || new Date().toISOString(),
  };
}

function parseNextBuyPriority(raw?: string | null): NextBuyPriority {
  if (raw === 'Must Buy Next' || raw === 'Shortlist' || raw === 'Sample First') {
    return raw;
  }
  return 'Must Buy Next';
}

function wishlistEntryToRecord(
  entry: WishlistEntry
): Omit<UserFragranceEntryRecord, 'id' | 'userId' | 'updatedAt'> {
  return {
    fragranceId: entry.fragrance.id,
    category: 'wishlist',
    format: entry.targetFormat || 'Full Bottle',
    shelfName: parseNextBuyPriority(entry.priority),
    batchCode: null,
    wearNotes: entry.note.trim() || null,
    personalRating: null,
    wearCount: 0,
    wearLog: [],
    createdAt: entry.addedAt || new Date().toISOString(),
  };
}

export function useCollectionStore() {
  const [authMode, setAuthMode] = useState<AuthMode>('local');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authProfile, setAuthProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncingCollection, setSyncingCollection] = useState(false);
  const [recoveryRequested, setRecoveryRequested] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  const [wishlist, setWishlist] = useState<WishlistEntry[]>(() => readStorage(WISHLIST_KEY, []));
  const [shelf, setShelf] = useState<ShelfEntry[]>(() => readStorage(SHELF_KEY, []));
  const [compare, setCompare] = useState<Fragrance[]>(() => readStorage(COMPARE_KEY, []));

  const authUserRef = useRef<AuthUser | null>(null);
  const explicitSignOutRef = useRef(false);
  const shelfRef = useRef<ShelfEntry[]>(shelf);
  const wishlistRef = useRef<WishlistEntry[]>(wishlist);
  const compareRef = useRef<Fragrance[]>(compare);
  const debounceTimersRef = useRef<Map<string, number>>(new Map());

  authUserRef.current = authUser;
  shelfRef.current = shelf;
  wishlistRef.current = wishlist;
  compareRef.current = compare;

  // Hydrate DB collection on login or session restore & merge any guest items safely
  const hydrateUserCollection = useCallback(
    async (user: AuthUser, mergeGuestEntries = true) => {
      setSyncingCollection(true);
      try {
        const dbRecords = await fetchUserEntries(user.id);
        const allIds = dbRecords.map((r) => r.fragranceId);
        const resolvedFragrances = await fetchFragrancesBatch(allIds);
        const byId = new Map<string, Fragrance>();
        for (const f of resolvedFragrances) {
          byId.set(f.id, f);
        }

        const nextShelf: ShelfEntry[] = [];
        const nextWishlist: WishlistEntry[] = [];
        const seenShelfIds = new Set<string>();
        const seenWishlistIds = new Set<string>();

        for (const rec of dbRecords) {
          const frag = byId.get(rec.fragranceId);
          if (!frag) continue;
          if (rec.category === 'wishlist') {
            if (seenWishlistIds.has(frag.id)) continue;
            seenWishlistIds.add(frag.id);
            nextWishlist.push({
              fragrance: frag,
              note: rec.wearNotes || '',
              priority: parseNextBuyPriority(rec.shelfName),
              targetFormat: rec.format || 'Full Bottle',
              addedAt: rec.createdAt || new Date().toISOString(),
            });
          } else {
            if (seenShelfIds.has(frag.id)) continue;
            seenShelfIds.add(frag.id);
            nextShelf.push({
              fragrance: frag,
              format: rec.format,
              personalRating: rec.personalRating,
              occasion: rec.wearNotes || '',
              wearNotes: rec.wearNotes || '',
              batchCode: rec.batchCode || '',
              shelfName: rec.shelfName || 'Signature Tier',
              wearCount: rec.wearCount || 0,
              wearLog: rec.wearLog || [],
              addedAt: rec.createdAt || new Date().toISOString(),
            });
          }
        }

        if (mergeGuestEntries) {
          const guestShelf = readStorage<ShelfEntry[]>(SHELF_KEY, []);
          const guestWishlist = readStorage<WishlistEntry[]>(WISHLIST_KEY, []);
          const mergedFallbackShelf = guestShelf.length > 0 ? guestShelf : shelfRef.current;
          const mergedFallbackWishlist =
            guestWishlist.length > 0 ? guestWishlist : wishlistRef.current;

          const toPersist: Array<Omit<UserFragranceEntryRecord, 'id' | 'userId' | 'updatedAt'>> = [];

          for (const g of mergedFallbackShelf) {
            if (!seenShelfIds.has(g.fragrance.id)) {
              seenShelfIds.add(g.fragrance.id);
              nextShelf.unshift(g);
              toPersist.push(shelfEntryToRecord(g));
            }
          }
          for (const g of mergedFallbackWishlist) {
            if (!seenWishlistIds.has(g.fragrance.id) && !seenShelfIds.has(g.fragrance.id)) {
              seenWishlistIds.add(g.fragrance.id);
              nextWishlist.unshift(g);
              toPersist.push(wishlistEntryToRecord(g));
            }
          }

          if (toPersist.length > 0) {
            await upsertUserEntries(user.id, toPersist);
            toast.success(`Synced ${toPersist.length} guest ${toPersist.length === 1 ? 'item' : 'items'} to your account`);
          }
        }

        clearGuestStorage();
        setShelf(nextShelf);
        setWishlist(nextWishlist);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Unable to sync your shelf from the database.');
      } finally {
        setSyncingCollection(false);
      }
    },
    []
  );

  // Initial session check
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;

    initAuthSession()
      .then(async (session) => {
        if (!active) return;
        setAuthMode(session.mode);
        setAuthUser(session.user);
        setAuthProfile(session.profile);
        if (session.user) {
          await hydrateUserCollection(session.user, true);
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    subscribeToAuthEvents(
      () => {
        setRecoveryRequested(true);
      },
      () => {
        if (authUserRef.current && !explicitSignOutRef.current) {
          // Persist local draft state before tearing down expired auth session
          writeStorage(SHELF_KEY, shelfRef.current);
          writeStorage(WISHLIST_KEY, wishlistRef.current);
          writeStorage(COMPARE_KEY, compareRef.current);
          setAuthUser(null);
          setAuthProfile(null);
          setSessionExpired(true);
          toast.error('Session expired — your shelf & Next Buy drafts are saved locally. Sign in to resume syncing.');
        }
        explicitSignOutRef.current = false;
      }
    ).then((cleanup) => {
      unsub = cleanup;
    });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [hydrateUserCollection]);

  // Persist to localStorage ONLY when browsing as a guest
  useEffect(() => {
    if (authUser) return;
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore quota errors
    }
  }, [wishlist, authUser]);

  useEffect(() => {
    if (authUser) return;
    try {
      window.localStorage.setItem(SHELF_KEY, JSON.stringify(shelf));
    } catch {
      // ignore quota errors
    }
  }, [shelf, authUser]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COMPARE_KEY, JSON.stringify(compare));
    } catch {
      // ignore quota errors
    }
  }, [compare]);

  const scheduleDebouncedPersist = useCallback(
    (timerKey: string, task: () => Promise<void>) => {
      const prev = debounceTimersRef.current.get(timerKey);
      if (prev) window.clearTimeout(prev);
      const timer = window.setTimeout(() => {
        debounceTimersRef.current.delete(timerKey);
        task().catch((err) => {
          toast.error(err instanceof Error ? err.message : 'Unable to save changes to your account.');
        });
      }, 360);
      debounceTimersRef.current.set(timerKey, timer);
    },
    []
  );

  const completeAuthentication = useCallback(
    async (user: AuthUser, profile: UserProfile | null) => {
      setAuthUser(user);
      setAuthProfile(profile);
      setSessionExpired(false);
      await hydrateUserCollection(user, true);
    },
    [hydrateUserCollection]
  );

  const refreshProfile = useCallback(async () => {
    const user = authUserRef.current;
    if (!user) return;
    const latest = await fetchUserProfile(user);
    if (latest) setAuthProfile(latest);
  }, []);

  const saveProfile = useCallback(
    async (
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
    ): Promise<UserProfile | null> => {
      const user = authUserRef.current;
      if (!user) {
        throw new Error('Sign in to save your collector profile.');
      }
      const updated = await saveUserProfile(user, patch);
      if (updated) {
        setAuthProfile(updated);
        toast.success('Collector profile saved');
      }
      return updated;
    },
    []
  );

  const signOutAndResetLocal = useCallback(async () => {
    explicitSignOutRef.current = true;
    // Clear any pending debounced writes before ending session
    for (const timer of debounceTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    debounceTimersRef.current.clear();

    await signOutAccount();
    setAuthUser(null);
    setAuthProfile(null);
    setRecoveryRequested(false);
    setSessionExpired(false);
    // Clear only local/in-memory UI state; never delete DB rows in profiles or user_fragrance_entries
    setWishlist([]);
    setShelf([]);
    setCompare([]);
    clearGuestStorage();
    toast('Signed out — your shelf and profile remain saved in your account');
  }, []);

  const isWishlisted = useCallback(
    (id: string) => wishlist.some((item) => item.fragrance.id === id),
    [wishlist]
  );

  const isOnShelf = useCallback(
    (id: string) => shelf.some((item) => item.fragrance.id === id),
    [shelf]
  );

  const isCompared = useCallback(
    (id: string) => compare.some((item) => item.id === id),
    [compare]
  );

  const toggleWishlist = useCallback((fragrance: Fragrance) => {
    const exists = wishlistRef.current.some((entry) => entry.fragrance.id === fragrance.id);
    if (exists) {
      toast(`${fragrance.name} removed from Next Buy list`);
      setWishlist((prev) => prev.filter((entry) => entry.fragrance.id !== fragrance.id));
      const user = authUserRef.current;
      if (user) {
        deleteUserEntry(user.id, fragrance.id, 'wishlist').catch(() => {
          toast.error('Could not remove Next Buy entry from account.');
        });
      }
      return;
    }

    const created: WishlistEntry = {
      fragrance,
      note: '',
      priority: 'Must Buy Next',
      targetFormat: 'Full Bottle',
      addedAt: new Date().toISOString(),
    };
    toast.success(`Added ${fragrance.name} to Next Buy list`);
    setWishlist((prev) => [created, ...prev]);

    const user = authUserRef.current;
    if (user) {
      upsertUserEntries(user.id, [wishlistEntryToRecord(created)]).catch(() => {
        toast.error('Could not save Next Buy entry to account.');
      });
    }
  }, []);

  const updateWishlistEntry = useCallback(
    (
      id: string,
      patch: Partial<Pick<WishlistEntry, 'note' | 'priority' | 'targetFormat'>>
    ) => {
      const existing = wishlistRef.current.find((entry) => entry.fragrance.id === id);
      if (!existing) return;

      const updatedEntry: WishlistEntry = { ...existing, ...patch };
      setWishlist((prev) =>
        prev.map((entry) => (entry.fragrance.id === id ? updatedEntry : entry))
      );

      const user = authUserRef.current;
      if (!user) return;

      const isTextEdit = patch.note !== undefined;
      if (isTextEdit) {
        scheduleDebouncedPersist(`wish:${id}`, () =>
          upsertUserEntries(user.id, [wishlistEntryToRecord(updatedEntry)])
        );
      } else {
        upsertUserEntries(user.id, [wishlistEntryToRecord(updatedEntry)]).catch(() => {
          toast.error('Could not save Next Buy update to account.');
        });
      }
    },
    [scheduleDebouncedPersist]
  );

  const updateWishlistNote = useCallback(
    (id: string, note: string) => {
      updateWishlistEntry(id, { note });
    },
    [updateWishlistEntry]
  );

  const toggleShelf = useCallback((fragrance: Fragrance) => {
    const existing = shelfRef.current.find((entry) => entry.fragrance.id === fragrance.id);
    if (existing) {
      toast(`${fragrance.name} removed from Shelf`);
      setShelf((prev) => prev.filter((entry) => entry.fragrance.id !== fragrance.id));
      const user = authUserRef.current;
      if (user) {
        deleteUserEntry(user.id, fragrance.id, shelfCategoryForFormat(existing.format)).catch(() => {
          toast.error('Could not remove bottle from account.');
        });
      }
      return;
    }

    const created: ShelfEntry = {
      fragrance,
      format: 'Full Bottle',
      personalRating: null,
      occasion: '',
      batchCode: '',
      wearNotes: '',
      shelfName: 'Signature Tier',
      wearCount: 0,
      wearLog: [],
      addedAt: new Date().toISOString(),
    };
    toast.success(`Added ${fragrance.name} to Perfume Shelf`);
    setShelf((prev) => [created, ...prev]);

    const user = authUserRef.current;
    if (user) {
      upsertUserEntries(user.id, [shelfEntryToRecord(created)]).catch(() => {
        toast.error('Could not save bottle to account.');
      });
    }
  }, []);

  const updateShelfEntry = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          ShelfEntry,
          | 'format'
          | 'personalRating'
          | 'occasion'
          | 'batchCode'
          | 'wearNotes'
          | 'shelfName'
          | 'wearCount'
          | 'wearLog'
        >
      >
    ) => {
      const existing = shelfRef.current.find((e) => e.fragrance.id === id);
      if (!existing) return;

      const normalizedPatch = { ...patch };
      if (patch.wearNotes !== undefined && patch.occasion === undefined) {
        normalizedPatch.occasion = patch.wearNotes;
      } else if (patch.occasion !== undefined && patch.wearNotes === undefined) {
        normalizedPatch.wearNotes = patch.occasion;
      }

      const nextEntry: ShelfEntry = { ...existing, ...normalizedPatch };
      setShelf((prev) =>
        prev.map((entry) => (entry.fragrance.id === id ? nextEntry : entry))
      );

      const user = authUserRef.current;
      if (!user) return;

      const oldCategory = shelfCategoryForFormat(existing.format);
      const newCategory = shelfCategoryForFormat(nextEntry.format);

      const persistTask = async () => {
        if (oldCategory !== newCategory) {
          await deleteUserEntry(user.id, id, oldCategory);
        }
        await upsertUserEntries(user.id, [shelfEntryToRecord(nextEntry)]);
      };

      const isTextEdit =
        patch.occasion !== undefined ||
        patch.wearNotes !== undefined ||
        patch.batchCode !== undefined ||
        patch.shelfName !== undefined;

      if (isTextEdit) {
        scheduleDebouncedPersist(`shelf:${id}`, persistTask);
      } else {
        persistTask().catch(() => {
          toast.error('Could not save bottle update to account.');
        });
      }
    },
    [scheduleDebouncedPersist]
  );

  const logShelfWear = useCallback((id: string) => {
    const nowIso = new Date().toISOString();
    const existing = shelfRef.current.find((e) => e.fragrance.id === id);
    if (!existing) return;

    const nextCount = (existing.wearCount || 0) + 1;
    const prevLog = Array.isArray(existing.wearLog) ? existing.wearLog : [];
    const nextEntry: ShelfEntry = {
      ...existing,
      wearCount: nextCount,
      wearLog: [nowIso, ...prevLog].slice(0, 30),
    };

    toast.success(`Logged wear #${nextCount} for ${existing.fragrance.name}`);
    setShelf((prev) => prev.map((entry) => (entry.fragrance.id === id ? nextEntry : entry)));

    const user = authUserRef.current;
    if (user) {
      upsertUserEntries(user.id, [shelfEntryToRecord(nextEntry)]).catch(() => {
        toast.error('Could not save wear entry to account.');
      });
    }
  }, []);

  const renameShelfTier = useCallback((fromName: string, toName: string) => {
    const cleanTarget = toName.trim();
    if (!cleanTarget || cleanTarget === fromName) return;

    const changed: ShelfEntry[] = [];
    setShelf((prev) =>
      prev.map((entry) => {
        if ((entry.shelfName?.trim() || 'Signature Tier') !== fromName) return entry;
        const updated = { ...entry, shelfName: cleanTarget };
        changed.push(updated);
        return updated;
      })
    );
    toast.success(`Renamed shelf to "${cleanTarget}"`);

    const user = authUserRef.current;
    if (user && changed.length > 0) {
      upsertUserEntries(user.id, changed.map(shelfEntryToRecord)).catch(() => {
        toast.error('Could not save renamed shelf tier to account.');
      });
    }
  }, []);

  const reorderShelf = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    setShelf((prev) => {
      const fromIndex = prev.findIndex((item) => item.fragrance.id === fromId);
      const toIndex = prev.findIndex((item) => item.fragrance.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  const moveWishlistToShelf = useCallback((fragrance: Fragrance) => {
    const existingWish = wishlistRef.current.find((w) => w.fragrance.id === fragrance.id);
    setWishlist((prev) => prev.filter((entry) => entry.fragrance.id !== fragrance.id));

    const alreadyOnShelf = shelfRef.current.some((entry) => entry.fragrance.id === fragrance.id);
    const created: ShelfEntry = {
      fragrance,
      format: existingWish?.targetFormat || 'Full Bottle',
      personalRating: null,
      occasion: existingWish?.note || '',
      wearNotes: existingWish?.note || '',
      batchCode: '',
      shelfName: 'Signature Tier',
      wearCount: 0,
      wearLog: [],
      addedAt: new Date().toISOString(),
    };

    if (!alreadyOnShelf) {
      toast.success(`Moved ${fragrance.name} from Next Buy to Shelf`);
      setShelf((prev) => [created, ...prev]);
    }

    const user = authUserRef.current;
    if (user) {
      Promise.all([
        deleteUserEntry(user.id, fragrance.id, 'wishlist'),
        !alreadyOnShelf ? upsertUserEntries(user.id, [shelfEntryToRecord(created)]) : Promise.resolve(),
      ]).catch(() => {
        toast.error('Could not sync moved bottle to account.');
      });
    }
  }, []);

  const toggleCompare = useCallback((fragrance: Fragrance) => {
    setCompare((prev) => {
      if (prev.some((item) => item.id === fragrance.id)) {
        toast(`${fragrance.name} removed from Comparison Sheet`);
        return prev.filter((item) => item.id !== fragrance.id);
      }
      toast.success(`Added ${fragrance.name} to Comparison Sheet`);
      if (prev.length >= 4) {
        return [...prev.slice(1), fragrance];
      }
      return [...prev, fragrance];
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompare([]);
    toast('Comparison matrix cleared');
  }, []);

  return {
    authMode,
    authUser,
    authProfile,
    authLoading,
    syncingCollection,
    recoveryRequested,
    sessionExpired,
    dismissSessionExpired: () => setSessionExpired(false),
    clearRecoveryRequested: () => setRecoveryRequested(false),
    completeAuthentication,
    refreshProfile,
    saveProfile,
    signOutAndResetLocal,
    wishlist,
    shelf,
    compare,
    isWishlisted,
    isOnShelf,
    isCompared,
    toggleWishlist,
    updateWishlistEntry,
    updateWishlistNote,
    toggleShelf,
    updateShelfEntry,
    logShelfWear,
    renameShelfTier,
    reorderShelf,
    moveWishlistToShelf,
    toggleCompare,
    clearCompare,
  };
}
