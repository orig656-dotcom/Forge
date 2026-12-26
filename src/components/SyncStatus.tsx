import { Check, CloudOff, Loader2, RefreshCw, UserRound, WifiOff } from 'lucide-react';
import { AUTO_SYNC_LABEL_HE, getAutoSyncLastSyncedAt, useAutoSyncStatus, type AutoSyncStatus } from '@/lib/autoSync';

const ICONS: Record<AutoSyncStatus, typeof Check> = {
  idle: RefreshCw,
  pending: RefreshCw,
  syncing: Loader2,
  synced: Check,
  offline: WifiOff,
  'signed-out': UserRound,
  error: RefreshCw,
  'not-configured': CloudOff,
};

function formatSyncTime(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return '';
  }
}

/**
 * Small auto-sync status indicator (used in the account/settings area).
 * Shows "מסונכרן / מסנכרן... / לא מקוון / לא מחובר" plus the last sync time.
 * Read-only — it never triggers a sync itself.
 */
export default function SyncStatus() {
  const status = useAutoSyncStatus();
  const Icon = ICONS[status];
  const lastSync = getAutoSyncLastSyncedAt();
  const color =
    status === 'synced'
      ? 'bg-emerald-400/10 text-emerald-300'
      : status === 'syncing' || status === 'pending'
        ? 'bg-sky-400/10 text-sky-300'
        : status === 'error'
          ? 'bg-red-500/10 text-red-300'
          : 'bg-stone-800/60 text-stone-400';

  return (
    <p role="status" className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${color}`}>
      <Icon className={`h-3.5 w-3.5 ${status === 'syncing' ? 'animate-spin' : ''}`} />
      {AUTO_SYNC_LABEL_HE[status]}
      {status === 'synced' && lastSync && <span className="font-semibold opacity-80">· {formatSyncTime(lastSync)}</span>}
    </p>
  );
}
