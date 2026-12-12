import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Play, RefreshCw, X } from 'lucide-react';
import { fetchEventDetails, replayEvent } from '../services/apiClient';
import { StatusBadge, formatRetryCountdown, formatTimestamp } from './StatusBadge';

export function EventInspectorModal({ eventId, onClose, onReplayed }) {
  const [eventData, setEventData] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isReplaying, setIsReplaying] = useState(false);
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

  async function handleReplay() {
    if (!eventId || isReplaying) return;
    setIsReplaying(true);
    setErrorMessage('');

    try {
      await replayEvent(eventId);
      await loadDetails();
      onReplayed?.();
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Replay failed');
    } finally {
      setIsReplaying(false);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col border border-white/25 bg-neutral-950 text-white">
        <div className="flex items-center justify-between border-b border-white/15 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider">Event Inspector</h2>
            <p className="mt-0.5 font-mono text-xs text-neutral-400">{eventId}</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadDetails}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 border border-white/25 px-3 py-1.5 text-xs uppercase tracking-wider text-white transition hover:bg-white hover:text-black disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleReplay}
              disabled={isLoading || isReplaying}
              className="inline-flex items-center gap-2 border border-white bg-white px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-black transition hover:bg-neutral-200 disabled:opacity-50"
            >
              {isReplaying ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {isReplaying ? 'Replaying...' : 'Replay Event'}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="border border-white/20 p-1.5 text-neutral-300 transition hover:bg-white hover:text-black"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMessage && (
            <div className="border border-white/30 bg-black p-3 font-mono text-xs text-neutral-200">
              {errorMessage}
            </div>
          )}

          {isLoading ? (
            <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-neutral-400">
              Loading event timeline...
            </div>
          ) : eventData ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="border border-white/15 bg-black p-3">
                  <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                    Status
                  </div>
                  <div className="mt-2">
                    <StatusBadge status={eventData.status} />
                  </div>
                </div>

                <div className="border border-white/15 bg-black p-3">
                  <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                    Endpoint
                  </div>
                  <div className="mt-1.5 text-sm font-medium">
                    {eventData.endpointId?.name || 'Deleted Endpoint'}
                  </div>
                  <div className="font-mono text-[11px] text-neutral-400">
                    /ingest/{eventData.endpointId?.slug || '—'}
                  </div>
                </div>

                <div className="border border-white/15 bg-black p-3">
                  <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                    Attempts
                  </div>
                  <div className="mt-1.5 font-mono text-sm">{eventData.attemptCount}</div>
                  <div className="font-mono text-[11px] text-neutral-400">
                    Created {formatTimestamp(eventData.createdAt)}
                  </div>
                </div>

                <div className="border border-white/15 bg-black p-3">
                  <div className="text-[11px] uppercase tracking-wider text-neutral-400">
                    Next Retry / Error
                  </div>
                  <div className="mt-1.5 font-mono text-xs">
                    {eventData.nextRetryAt
                      ? `${formatRetryCountdown(eventData.nextRetryAt)} (${formatTimestamp(eventData.nextRetryAt)})`
                      : 'None scheduled'}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-neutral-400">
                    {eventData.lastError || 'No error'}
                  </div>
                </div>
              </div>

              <section>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-300">
                  Delivery Attempts Timeline ({attempts.length})
                </h3>

                {attempts.length === 0 ? (
                  <div className="border border-white/15 bg-black p-4 font-mono text-xs text-neutral-400">
                    No delivery attempts recorded yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {attempts.map((attempt) => (
                      <div
                        key={attempt._id}
                        className="border border-white/15 bg-black p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-3 font-mono">
                            <span className="border border-white/25 px-2 py-0.5 font-semibold">
                              Attempt #{attempt.attemptNumber}
                            </span>
                            <span>
                              HTTP{' '}
                              {attempt.httpStatus !== null ? attempt.httpStatus : 'NETWORK/TIMEOUT'}
                            </span>
                            <span className="text-neutral-400">{attempt.latencyMs}ms</span>
                          </div>
                          <span className="font-mono text-[11px] text-neutral-400">
                            {formatTimestamp(attempt.createdAt)}
                          </span>
                        </div>

                        {(attempt.error || attempt.responseBody) && (
                          <div className="mt-2 border-t border-white/10 pt-2 font-mono text-[11px] text-neutral-300 break-all">
                            {attempt.error ? `Error: ${attempt.error}` : ''}
                            {attempt.error && attempt.responseBody ? ' | ' : ''}
                            {attempt.responseBody ? `Response: ${attempt.responseBody}` : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveJsonTab('payload')}
                      className={`border px-3 py-1 text-xs font-medium uppercase tracking-wider transition ${
                        activeJsonTab === 'payload'
                          ? 'border-white bg-white text-black'
                          : 'border-white/20 bg-black text-neutral-400 hover:text-white'
                      }`}
                    >
                      Raw JSON Payload
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveJsonTab('headers')}
                      className={`border px-3 py-1 text-xs font-medium uppercase tracking-wider transition ${
                        activeJsonTab === 'headers'
                          ? 'border-white bg-white text-black'
                          : 'border-white/20 bg-black text-neutral-400 hover:text-white'
                      }`}
                    >
                      Headers
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1.5 border border-white/25 px-3 py-1 text-xs uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
                  >
                    {copiedJson ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedJson ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>

                <pre className="max-h-64 overflow-auto border border-white/15 bg-black p-4 font-mono text-xs text-neutral-200">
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
