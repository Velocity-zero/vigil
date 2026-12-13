import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, X } from 'lucide-react';
import { fetchEventDetails, replayEvent } from '../services/apiClient';
import ReplayButton from './ReplayButton';
import { StatusBadge, formatRetryCountdown, formatTimestamp } from './StatusBadge';

function getAttemptDotClass(httpStatus) {
  if (httpStatus !== null && httpStatus >= 200 && httpStatus < 300) {
    return 'bg-emerald-400';
  }
  if (httpStatus !== null && httpStatus >= 400 && httpStatus < 500) {
    return 'bg-rose-400';
  }
  return 'bg-amber-400';
}

export function EventInspectorModal({ eventId, onClose, onReplayed }) {
  const [eventData, setEventData] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeJsonTab, setActiveJsonTab] = useState('payload');
  const [copiedJson, setCopiedJson] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!eventId) return;
    setErrorMessage('');
    try {
      const data = await fetchEventDetails(eventId);
      setEventData(data.event);
      setAttempts(data.attempts || []);
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to load event details');
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    setIsLoading(true);
    loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    if (eventData?.status !== 'RETRYING' && eventData?.status !== 'PENDING') {
      return undefined;
    }

    const intervalId = setInterval(() => {
      loadDetails();
    }, 3000);

    return () => clearInterval(intervalId);
  }, [eventData?.status, loadDetails]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function handleManualRefresh() {
    if (isRefreshing || isLoading) return;
    setIsRefreshing(true);
    try {
      await Promise.all([
        loadDetails(),
        new Promise((resolve) => setTimeout(resolve, 350)),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleReplay() {
    if (!eventId) return;
    setErrorMessage('');

    try {
      await replayEvent(eventId);
      await loadDetails();
      onReplayed?.();
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Replay failed');
      throw error;
    }
  }

  async function handleCopyJson() {
    if (!eventData) return;
    const rawObject = activeJsonTab === 'payload' ? eventData.payload : eventData.headers;
    try {
      await navigator.clipboard.writeText(JSON.stringify(rawObject ?? {}, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  if (!eventId) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <div className="vigil-glass-elevated flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl text-white">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-white">Event Inspector</h2>
            <p className="mt-0.5 truncate font-mono text-xs text-zinc-500">{eventId}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-white' : ''}`} />
              Refresh
            </button>

            <ReplayButton
              size="md"
              idleLabel="Replay Event"
              replayingLabel="Replaying…"
              doneLabel="Replayed"
              disabled={isLoading}
              onReplay={handleReplay}
            />

            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="rounded-full border border-white/[0.08] bg-white/[0.03] p-1.5 text-zinc-400 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMessage && (
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-200">
              {errorMessage}
            </div>
          )}

          {isLoading ? (
            <div className="py-16 text-center text-xs text-zinc-500">
              Loading event timeline…
            </div>
          ) : eventData ? (
            <>
              {/* Metadata Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="vigil-well rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-zinc-500">Status</div>
                  <div className="mt-2">
                    <StatusBadge status={eventData.status} />
                  </div>
                </div>

                <div className="vigil-well rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-zinc-500">Endpoint</div>
                  <div className="mt-1.5 truncate text-sm font-medium text-white">
                    {eventData.endpointId?.name || 'Deleted Endpoint'}
                  </div>
                  <div className="truncate font-mono text-[11px] text-zinc-500">
                    /ingest/{eventData.endpointId?.slug || '—'}
                  </div>
                </div>

                <div className="vigil-well rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-zinc-500">Attempts</div>
                  <div className="mt-1.5 font-mono text-sm font-semibold text-white">
                    {eventData.attemptCount}
                  </div>
                  <div className="truncate font-mono text-[11px] text-zinc-500">
                    {formatTimestamp(eventData.createdAt)}
                  </div>
                </div>

                <div className="vigil-well rounded-xl p-3.5">
                  <div className="text-[11px] font-medium text-zinc-500">Next Retry / Error</div>
                  <div className="mt-1.5 truncate font-mono text-xs text-zinc-200">
                    {eventData.nextRetryAt
                      ? formatRetryCountdown(eventData.nextRetryAt)
                      : 'None scheduled'}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
                    {eventData.lastError || 'No error'}
                  </div>
                </div>
              </div>

              {/* Vertical Connected Delivery Attempts Timeline */}
              <section>
                <h3 className="mb-3 text-xs font-medium text-zinc-400">
                  Delivery Attempts Timeline ({attempts.length})
                </h3>

                {attempts.length === 0 ? (
                  <div className="vigil-well rounded-xl p-4 font-mono text-xs text-zinc-500">
                    No delivery attempts recorded yet.
                  </div>
                ) : (
                  <div className="relative space-y-3 pl-5">
                    <div
                      aria-hidden="true"
                      className="absolute bottom-4 left-[7px] top-4 w-px bg-white/[0.08]"
                    />

                    {attempts.map((attempt) => {
                      const dotClass = getAttemptDotClass(attempt.httpStatus);
                      return (
                        <div key={attempt._id} className="relative">
                          <span
                            aria-hidden="true"
                            className={`absolute -left-5 top-4 h-3.5 w-3.5 rounded-full border-[3px] border-[#0e0e10] ${dotClass}`}
                          />

                          <div className="vigil-well rounded-xl p-4 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 font-mono">
                                <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-white">
                                  Attempt #{attempt.attemptNumber}
                                </span>
                                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-zinc-200">
                                  HTTP{' '}
                                  {attempt.httpStatus !== null
                                    ? attempt.httpStatus
                                    : 'NETWORK/TIMEOUT'}
                                </span>
                                <span className="text-[11px] text-zinc-400">
                                  {attempt.latencyMs}ms
                                </span>
                              </div>
                              <span className="font-mono text-[11px] text-zinc-500">
                                {formatTimestamp(attempt.createdAt)}
                              </span>
                            </div>

                            {(attempt.error || attempt.responseBody) && (
                              <div className="mt-2.5 rounded-lg border border-white/[0.05] bg-black/50 px-3 py-2 font-mono text-[11px] text-zinc-300 break-all">
                                {attempt.error ? `Error: ${attempt.error}` : ''}
                                {attempt.error && attempt.responseBody ? ' · ' : ''}
                                {attempt.responseBody ? `Response: ${attempt.responseBody}` : ''}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Raw JSON Payload & Headers Viewer */}
              <section>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
                    <button
                      type="button"
                      onClick={() => setActiveJsonTab('payload')}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        activeJsonTab === 'payload'
                          ? 'bg-white text-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Raw JSON Payload
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveJsonTab('headers')}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        activeJsonTab === 'headers'
                          ? 'bg-white text-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Headers
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                  >
                    {copiedJson ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedJson ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>

                <pre className="vigil-well max-h-64 overflow-auto rounded-xl p-4 font-mono text-xs leading-relaxed text-zinc-200">
                  {JSON.stringify(
                    activeJsonTab === 'payload' ? eventData.payload : eventData.headers,
                    null,
                    2
                  )}
                </pre>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default EventInspectorModal;
