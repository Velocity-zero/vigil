import { AlertTriangle, Check, Clock, RefreshCw } from 'lucide-react';

const STATUS_STYLES = {
  DELIVERED: {
    label: 'DELIVERED',
    className: 'border-white bg-white text-black font-semibold',
    Icon: Check,
  },
  RETRYING: {
    label: 'RETRYING',
    className: 'border-white/70 bg-neutral-900 text-white border-dashed',
    Icon: RefreshCw,
  },
  DEAD_LETTER: {
    label: 'DEAD_LETTER',
    className: 'border-white bg-black text-white font-semibold',
    Icon: AlertTriangle,
  },
  PENDING: {
    label: 'PENDING',
    className: 'border-white/30 bg-black text-neutral-300',
    Icon: Clock,
  },
};

export function StatusBadge({ status }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.PENDING;
  const Icon = config.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider ${config.className}`}
    >
      <Icon className={`h-3 w-3 ${status === 'RETRYING' ? 'animate-spin' : ''}`} />
      {config.label}
    </span>
  );
}

export function formatShortId(id = '') {
  if (!id || id.length <= 10) return id;
  return `…${id.slice(-8)}`;
}

export function formatTimestamp(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export function formatRetryCountdown(nextRetryAt) {
  if (!nextRetryAt) return '—';
  const diffMs = new Date(nextRetryAt).getTime() - Date.now();
  if (diffMs <= 0) return 'due now';
  const diffSec = Math.ceil(diffMs / 1000);
  if (diffSec < 60) return `in ${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `in ${mins}m ${secs}s`;
}
