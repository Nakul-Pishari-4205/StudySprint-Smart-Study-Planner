import React from 'react';
import { WifiOff } from 'lucide-react';

interface OfflineIndicatorProps {
  isOnline: boolean;
  manualOffline?: boolean;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isOnline,
  manualOffline = false,
}) => {
  if (isOnline && !manualOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg dark:bg-amber-600"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>
        {manualOffline && isOnline
          ? 'Offline Mode active — All sessions, flashcards, and planner blocks stay local. Switch to Online on the Homepage anytime.'
          : 'Device offline — Sessions, flashcards, timer & planner saved locally. Reconnect for live research & holiday sync.'}
      </span>
    </div>
  );
};
