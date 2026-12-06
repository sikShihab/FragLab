import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { Fragrance, ShelfEntry, WishlistEntry } from '../types/fragrance';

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

export function useCollectionStore() {
  const [wishlist, setWishlist] = useState<WishlistEntry[]>(() => readStorage(WISHLIST_KEY, []));
  const [shelf, setShelf] = useState<ShelfEntry[]>(() => readStorage(SHELF_KEY, []));
  const [compare, setCompare] = useState<Fragrance[]>(() => readStorage(COMPARE_KEY, []));

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore storage quota errors
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SHELF_KEY, JSON.stringify(shelf));
    } catch {
      // ignore storage quota errors
    }
  }, [shelf]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COMPARE_KEY, JSON.stringify(compare));
    } catch {
      // ignore storage quota errors
    }
  }, [compare]);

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
    setWishlist((prev) => {
      const exists = prev.some((entry) => entry.fragrance.id === fragrance.id);
      if (exists) {
        toast(`${fragrance.name} removed from Wishlist`);
        return prev.filter((entry) => entry.fragrance.id !== fragrance.id);
      }
      toast.success(`Saved ${fragrance.name} to Wishlist`);
      return [{ fragrance, note: '', addedAt: new Date().toISOString() }, ...prev];
    });
  }, []);

  const updateWishlistNote = useCallback((id: string, note: string) => {
    setWishlist((prev) =>
      prev.map((entry) => (entry.fragrance.id === id ? { ...entry, note } : entry))
    );
  }, []);

  const toggleShelf = useCallback((fragrance: Fragrance) => {
    setShelf((prev) => {
      const exists = prev.some((entry) => entry.fragrance.id === fragrance.id);
      if (exists) {
        toast(`${fragrance.name} removed from Cabinet`);
        return prev.filter((entry) => entry.fragrance.id !== fragrance.id);
      }
      toast.success(`Added ${fragrance.name} to Perfume Cabinet`);
      return [
        {
          fragrance,
          format: 'Full Bottle',
          personalRating: null,
          occasion: '',
          shelfName: 'Signature Tier',
          wearCount: 0,
          wearLog: [],
          addedAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });
  }, []);

  const updateShelfEntry = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          ShelfEntry,
          'format' | 'personalRating' | 'occasion' | 'shelfName' | 'wearCount' | 'wearLog'
        >
      >
    ) => {
      setShelf((prev) =>
        prev.map((entry) => (entry.fragrance.id === id ? { ...entry, ...patch } : entry))
      );
    },
    []
  );

  const logShelfWear = useCallback((id: string) => {
    const nowIso = new Date().toISOString();
    setShelf((prev) =>
      prev.map((entry) => {
        if (entry.fragrance.id !== id) return entry;
        const nextCount = (entry.wearCount || 0) + 1;
        const prevLog = Array.isArray(entry.wearLog) ? entry.wearLog : [];
        toast.success(`Logged wear #${nextCount} for ${entry.fragrance.name}`);
        return {
          ...entry,
          wearCount: nextCount,
          wearLog: [nowIso, ...prevLog].slice(0, 30),
        };
      })
    );
  }, []);

  const renameShelfTier = useCallback((fromName: string, toName: string) => {
    const cleanTarget = toName.trim();
    if (!cleanTarget || cleanTarget === fromName) return;
    setShelf((prev) =>
      prev.map((entry) =>
        (entry.shelfName?.trim() || 'Signature Tier') === fromName
          ? { ...entry, shelfName: cleanTarget }
          : entry
      )
    );
    toast.success(`Renamed shelf to "${cleanTarget}"`);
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
    setWishlist((prev) => prev.filter((entry) => entry.fragrance.id !== fragrance.id));
    setShelf((prev) => {
      if (prev.some((entry) => entry.fragrance.id === fragrance.id)) return prev;
      toast.success(`Moved ${fragrance.name} to Perfume Cabinet`);
      return [
        {
          fragrance,
          format: 'Full Bottle',
          personalRating: null,
          occasion: '',
          shelfName: 'Signature Tier',
          wearCount: 0,
          addedAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });
  }, []);

  const toggleCompare = useCallback((fragrance: Fragrance) => {
    setCompare((prev) => {
      if (prev.some((item) => item.id === fragrance.id)) {
        toast(`${fragrance.name} removed from Compare Lab`);
        return prev.filter((item) => item.id !== fragrance.id);
      }
      toast.success(`Added ${fragrance.name} to Compare Lab`);
      if (prev.length >= 4) {
        return [...prev.slice(1), fragrance];
      }
      return [...prev, fragrance];
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompare([]);
    toast('Compare matrix cleared');
  }, []);

  return {
    wishlist,
    shelf,
    compare,
    isWishlisted,
    isOnShelf,
    isCompared,
    toggleWishlist,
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
