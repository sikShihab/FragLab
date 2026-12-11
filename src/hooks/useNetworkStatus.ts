import { useEffect, useState } from 'react';

interface NetworkInformationLike {
  effectiveType?: string;
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function readConnectionState(): { isOnline: boolean; isSlowConnection: boolean } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isOnline: true, isSlowConnection: false };
  }
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  const effectiveType = nav.connection?.effectiveType;
  const isSlowConnection =
    Boolean(nav.connection?.saveData) ||
    effectiveType === '2g' ||
    effectiveType === 'slow-2g';
  return {
    isOnline: navigator.onLine !== false,
    isSlowConnection,
  };
}

export function useNetworkStatus() {
  const [status, setStatus] = useState(readConnectionState);

  useEffect(() => {
    const update = () => setStatus(readConnectionState());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);

    const nav = navigator as Navigator & { connection?: NetworkInformationLike };
    nav.connection?.addEventListener?.('change', update);

    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      nav.connection?.removeEventListener?.('change', update);
    };
  }, []);

  return status;
}
