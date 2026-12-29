import { useEffect, useState } from 'react';
import { OfflineSignalIcon } from './PranchetaIcons';

export function OfflineIndicator() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-1 rounded-[9px] border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-200"
    >
      <OfflineSignalIcon className="h-3 w-3" />
      Sem conexão
    </span>
  );
}
