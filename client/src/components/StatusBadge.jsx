const STATUS_STYLES = {
  DELIVERED: {
    label: 'DELIVERED',
    dotClass: 'bg-emerald-400',
    pillClass: 'border-white/[0.08] bg-white/[0.04] text-zinc-100',
  },
  RETRYING: {
    label: 'RETRYING',
    dotClass: 'bg-amber-400 animate-pulse',
    pillClass: 'border-white/[0.08] bg-white/[0.04] text-zinc-100',
  },
  DEAD_LETTER: {
    label: 'DEAD_LETTER',
    dotClass: 'bg-rose-400',
    pillClass: 'border-rose-400/20 bg-rose-500/[0.08] text-rose-100',
  },
  PENDING: {
    label: 'PENDING',
    dotClass: 'bg-zinc-400',
    pillClass: 'border-white/[0.07] bg-white/[0.03] text-zinc-300',
  },
};

export function StatusBadge({ status }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.PENDING;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-tight ${config.pillClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dotClass}`} />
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
