import { useEffect, useRef, useState } from 'react';
import { Check, Play, RotateCw } from 'lucide-react';

const MIN_ANIMATION_MS = 700;
const DONE_DISPLAY_MS = 1150;

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function ReplayButton({
  onReplay,
  disabled = false,
  size = 'sm',
  idleLabel = 'Replay',
  replayingLabel = 'Replaying',
  doneLabel = 'Replayed',
}) {
  const [phase, setPhase] = useState('idle'); // 'idle' | 'replaying' | 'done'
  const isMountedRef = useRef(true);
  const doneTimerRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (doneTimerRef.current) {
        clearTimeout(doneTimerRef.current);
      }
    };
  }, []);

  async function handleClick() {
    if (disabled || phase === 'replaying') return;

    if (doneTimerRef.current) {
      clearTimeout(doneTimerRef.current);
      doneTimerRef.current = null;
    }

    setPhase('replaying');

    try {
      await Promise.all([Promise.resolve(onReplay?.()), wait(MIN_ANIMATION_MS)]);
      if (!isMountedRef.current) return;

      setPhase('done');
      doneTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setPhase('idle');
        }
      }, DONE_DISPLAY_MS);
    } catch {
      if (isMountedRef.current) {
        setPhase('idle');
      }
    }
  }

  const isCompact = size === 'sm';
  const iconClass = isCompact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0';
  const sizeClass = isCompact
    ? 'w-[100px] gap-1.5 px-3 py-1 text-[11px]'
    : 'w-[136px] gap-1.5 px-4 py-1.5 text-xs';

  let stateClass =
    'border-transparent bg-white text-black hover:bg-zinc-200 active:scale-[0.98]';
  if (phase === 'replaying') {
    stateClass = 'border-white/20 bg-white/[0.12] text-white cursor-wait';
  } else if (phase === 'done') {
    stateClass = 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200';
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || phase === 'replaying'}
      aria-busy={phase === 'replaying'}
      className={`group inline-flex items-center justify-center rounded-full border font-medium transition-all duration-300 ease-out disabled:cursor-not-allowed ${
        disabled && phase === 'idle' ? 'opacity-50' : ''
      } ${sizeClass} ${stateClass}`}
    >
      {phase === 'replaying' ? (
        <RotateCw className={`${iconClass} vigil-replay-spin`} />
      ) : phase === 'done' ? (
        <Check className={`${iconClass} text-emerald-400 vigil-check-pop`} />
      ) : (
        <Play className={`${iconClass} transition-transform duration-300 ease-out group-hover:scale-110`} />
      )}
      <span>
        {phase === 'replaying'
          ? replayingLabel
          : phase === 'done'
            ? doneLabel
            : idleLabel}
      </span>
    </button>
  );
}

export default ReplayButton;
