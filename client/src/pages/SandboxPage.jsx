import { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  Eye,
  Lock,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Unlock,
  Zap,
} from 'lucide-react';
import EventInspectorModal from '../components/EventInspectorModal';
import {
  StatusBadge,
  formatRetryCountdown,
  formatShortId,
} from '../components/StatusBadge';
import {
  API_BASE_URL,
  computeHmacSha256Hex,
  createEndpoint,
  fetchEndpoints,
  fetchEvents,
  fetchSimulatorState,
  ingestWebhook,
  replayEvent,
  updateSimulatorMode,
} from '../services/apiClient';

const FAULT_MODES = [
  { id: 'ONLINE', label: 'ONLINE (200 OK)', description: 'Normal healthy delivery' },
  {
    id: 'SERVER DOWN',
    modeValue: 'DOWN',
    label: 'SERVER DOWN (503)',
    description: 'Triggers exponential retry queue',
  },
  {
    id: 'RESTARTING',
    label: 'RESTARTING (2× 503 → 200)',
    description: 'Fails twice then auto-recovers',
  },
  {
    id: 'BAD REQUEST',
    modeValue: 'BAD_REQUEST',
    label: 'BAD REQUEST (400)',
    description: 'Non-retryable → straight to DLQ',
  },
  {
    id: 'TIMEOUT',
    label: 'TIMEOUT (5s Delay)',
    description: 'Exceeds Vigil 4s abort threshold',
  },
];

export function SandboxPage() {
  const [endpoints, setEndpoints] = useState([]);
  const [selectedEndpointId, setSelectedEndpointId] = useState('');

  const [signWithHmac, setSignWithHmac] = useState(true);
  const [sendInvalidSignature, setSendInvalidSignature] = useState(false);

  const [simulatorState, setSimulatorState] = useState({
    mode: 'ONLINE',
    restartingFailuresLeft: 2,
    subscriptionStatus: 'LOCKED',
    lastOrder: null,
  });
  const [recentEvents, setRecentEvents] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingDemo, setIsCreatingDemo] = useState(false);
  const [isSendingPayment, setIsSendingPayment] = useState(false);
  const [isUpdatingMode, setIsUpdatingMode] = useState(false);
  const [replayingId, setReplayingId] = useState('');
  const [inspectedEventId, setInspectedEventId] = useState('');

  const [ingestFeedback, setIngestFeedback] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const loadSandboxData = useCallback(async () => {
    try {
      const [endpointList, simState, eventsResp] = await Promise.all([
        fetchEndpoints(),
        fetchSimulatorState(),
        fetchEvents({ limit: 5 }),
      ]);

      setEndpoints(endpointList);
      setSelectedEndpointId((current) => {
        if (current && endpointList.some((ep) => ep._id === current)) {
          return current;
        }
        return endpointList[0]?._id || '';
      });
      setSimulatorState(simState);
      setRecentEvents(eventsResp.events || []);
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to load sandbox state');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSandboxData();
  }, [loadSandboxData]);

  useEffect(() => {
    const intervalId = setInterval(async () => {
      try {
        const [simState, eventsResp] = await Promise.all([
          fetchSimulatorState(),
          fetchEvents({ limit: 5 }),
        ]);
        setSimulatorState(simState);
        setRecentEvents(eventsResp.events || []);
      } catch {
        // Silent background poll
      }
    }, 2000);

    return () => clearInterval(intervalId);
  }, []);

  const selectedEndpoint = endpoints.find((ep) => ep._id === selectedEndpointId) || null;

  async function handleAutoCreateDemoEndpoint() {
    setIsCreatingDemo(true);
    setErrorMessage('');
    try {
      const created = await createEndpoint({
        name: 'Razorpay Payments',
        targetUrl: `${API_BASE_URL}/api/simulator/mock-target`,
        retryPolicy: {
          strategy: 'EXPONENTIAL',
          maxRetries: 2,
          baseDelaySec: 5,
        },
      });
      await loadSandboxData();
      setSelectedEndpointId(created._id);
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to auto-create demo endpoint');
    } finally {
      setIsCreatingDemo(false);
    }
  }

  async function handleSimulatePayment() {
    if (!selectedEndpoint) return;
    setIsSendingPayment(true);
    setIngestFeedback(null);
    setErrorMessage('');

    const orderId = `order_${Date.now().toString(36)}`;
    const paymentId = `pay_${Math.random().toString(36).slice(2, 10)}`;
    const payload = {
      event: 'payment.captured',
      provider: 'razorpay',
      orderId,
      paymentId,
      plan: 'PrimeStream Monthly Plan',
      amount: 99900,
      currency: 'INR',
      displayAmount: '₹999',
      capturedAt: new Date().toISOString(),
    };

    const rawJsonBody = JSON.stringify(payload);
    let signatureHeader = '';

    try {
      if (sendInvalidSignature) {
        signatureHeader = 'sha256=invalid_signature_demo_0000';
      } else if (signWithHmac && selectedEndpoint.secret) {
        const hexDigest = await computeHmacSha256Hex(selectedEndpoint.secret, rawJsonBody);
        signatureHeader = `sha256=${hexDigest}`;
      }

      const result = await ingestWebhook(selectedEndpoint.slug, rawJsonBody, signatureHeader);
      setIngestFeedback({
        ok: true,
        message: `202 Accepted — Event ${result.eventId} queued (${orderId})`,
      });
      await loadSandboxData();
    } catch (error) {
      const status = error.response?.status;
      const errMsg = error.response?.data?.error || error.message;
      setIngestFeedback({
        ok: false,
        message: `${status || 'Error'}: ${errMsg}`,
      });
    } finally {
      setIsSendingPayment(false);
    }
  }

  async function handleSwitchMode(modeValue) {
    setIsUpdatingMode(true);
    setErrorMessage('');
    try {
      const updated = await updateSimulatorMode({ mode: modeValue });
      setSimulatorState(updated);
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to update fault mode');
    } finally {
      setIsUpdatingMode(false);
    }
  }

  async function handleResetSubscription() {
    setIsUpdatingMode(true);
    setErrorMessage('');
    try {
      const updated = await updateSimulatorMode({ reset: true });
      setSimulatorState(updated);
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to reset subscription');
    } finally {
      setIsUpdatingMode(false);
    }
  }

  async function handleInlineReplay(eventId) {
    setReplayingId(eventId);
    try {
      await replayEvent(eventId);
      await loadSandboxData();
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Replay failed');
    } finally {
      setReplayingId('');
    }
  }

  if (isLoading) {
    return (
      <div className="vigil-glass rounded-2xl px-6 py-16 text-center text-xs text-zinc-500">
        Initializing Live Sandbox…
      </div>
    );
  }

  const isSubscriptionActive = simulatorState.subscriptionStatus === 'ACTIVE';

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-200">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Panel: Customer & Razorpay Checkout Simulator */}
        <section className="vigil-glass flex flex-col justify-between space-y-6 rounded-2xl p-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
              <div className="flex items-center gap-2.5">
                <CreditCard className="h-4 w-4 text-zinc-300" />
                <h2 className="text-sm font-semibold tracking-tight text-white">
                  Customer &amp; Razorpay Checkout
                </h2>
              </div>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
                Webhook Producer
              </span>
            </div>

            {/* Apple-Pay-style Minimalist Checkout Card */}
            <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium text-zinc-400">Checkout Order</p>
                  <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
                    PrimeStream Monthly Plan
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Dispatches <span className="font-mono text-zinc-200">payment.captured</span> to
                    your Vigil ingest route.
                  </p>
                </div>
                <div className="text-right font-mono">
                  <span className="text-2xl font-semibold tracking-tight text-white">₹999</span>
                  <p className="text-[11px] text-zinc-500">/ month</p>
                </div>
              </div>
            </div>

            {endpoints.length === 0 ? (
              <div className="vigil-well space-y-3 rounded-xl p-4">
                <p className="text-xs text-zinc-300">
                  No webhook endpoints exist yet. Provision a demo route connected to Vigil&apos;s built-in mock merchant server in one click:
                </p>
                <button
                  type="button"
                  onClick={handleAutoCreateDemoEndpoint}
                  disabled={isCreatingDemo}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-medium text-black transition hover:bg-zinc-200 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {isCreatingDemo ? 'Creating Demo Endpoint…' : 'Auto-Create Demo Endpoint'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300">
                    Target Ingest Endpoint
                  </label>
                  <select
                    value={selectedEndpointId}
                    onChange={(e) => setSelectedEndpointId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#0e0e11] px-3.5 py-2.5 font-mono text-xs text-white focus:border-white/30 focus:outline-none"
                  >
                    {endpoints.map((ep) => (
                      <option key={ep._id} value={ep._id}>
                        {ep.name} (/ingest/{ep.slug}){ep.isActive ? '' : ' [PAUSED]'}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedEndpoint && !selectedEndpoint.isActive && (
                  <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 font-mono text-xs text-amber-200">
                    This endpoint is currently PAUSED and will return 404 on ingest. Activate it in the Endpoints tab or select an active endpoint.
                  </div>
                )}

                <div className="vigil-well space-y-2.5 rounded-xl p-4 text-xs">
                  <label className="flex cursor-pointer items-center gap-2.5 text-zinc-200">
                    <input
                      type="checkbox"
                      checked={signWithHmac && !sendInvalidSignature}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSendInvalidSignature(false);
                          setSignWithHmac(true);
                        } else {
                          setSignWithHmac(false);
                        }
                      }}
                      className="h-3.5 w-3.5 rounded accent-white"
                    />
                    <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Sign with HMAC-SHA256</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2.5 text-zinc-300">
                    <input
                      type="checkbox"
                      checked={sendInvalidSignature}
                      onChange={(e) => setSendInvalidSignature(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-white"
                    />
                    <span>Send Invalid Signature (demo 401 rejection)</span>
                  </label>

                  <p className="border-t border-white/[0.06] pt-2.5 font-mono text-[11px] text-zinc-500">
                    Active signature mode:{' '}
                    <span className="text-zinc-200">
                      {sendInvalidSignature
                        ? 'Invalid HMAC (expects 401)'
                        : signWithHmac
                          ? 'Valid HMAC-SHA256'
                          : 'Unsigned payload'}
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleSimulatePayment}
              disabled={!selectedEndpoint || isSendingPayment}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-medium text-black shadow-[0_1px_2px_rgba(0,0,0,0.4)] transition hover:bg-zinc-200 active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Zap className="h-4 w-4" />
              {isSendingPayment ? 'Sending Webhook…' : 'Simulate ₹999 Payment'}
            </button>

            {ingestFeedback && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 font-mono text-xs ${
                  ingestFeedback.ok
                    ? 'border-emerald-400/20 bg-emerald-500/[0.08] text-emerald-100'
                    : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
                }`}
              >
                {ingestFeedback.message}
              </div>
            )}
          </div>
        </section>

        {/* Right Panel: Merchant Server & 5 Fault Switches */}
        <section className="vigil-glass flex flex-col justify-between space-y-6 rounded-2xl p-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
              <div className="flex items-center gap-2.5">
                <Server className="h-4 w-4 text-zinc-300" />
                <h2 className="text-sm font-semibold tracking-tight text-white">
                  Merchant Server &amp; 5 Fault Switches
                </h2>
              </div>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
                Mock Target
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {FAULT_MODES.map((item) => {
                const modeKey = item.modeValue || item.id;
                const isSelected = simulatorState.mode === modeKey;

                return (
                  <button
                    key={modeKey}
                    type="button"
                    disabled={isUpdatingMode}
                    onClick={() => handleSwitchMode(modeKey)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition ${
                      isSelected
                        ? 'border-white bg-white text-black shadow-[0_4px_24px_rgba(255,255,255,0.1)]'
                        : 'border-white/[0.07] bg-white/[0.02] text-white hover:border-white/20 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div>
                      <div className="font-mono text-xs font-semibold">{item.label}</div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          isSelected ? 'text-zinc-600' : 'text-zinc-400'
                        }`}
                      >
                        {item.description}
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${
                        isSelected
                          ? 'bg-black/10 text-black'
                          : 'border border-white/[0.07] text-zinc-500'
                      }`}
                    >
                      {isSelected ? 'ACTIVE' : 'SELECT'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Customer Subscription Status */}
          <div className="vigil-well rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-zinc-500">
                  Customer Subscription Status
                </p>
                <div className="mt-1.5 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isSubscriptionActive
                        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]'
                        : 'bg-zinc-500'
                    }`}
                  />
                  {isSubscriptionActive ? (
                    <Unlock className="h-3.5 w-3.5 text-white" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-zinc-400" />
                  )}
                  <span className="font-mono text-xs font-medium text-white">
                    {isSubscriptionActive
                      ? 'ACTIVE (Unlocked)'
                      : 'LOCKED (Payment Processing...)'}
                  </span>
                </div>
                <p className="mt-2 font-mono text-[11px] text-zinc-500">
                  Last Order:{' '}
                  <span className="text-zinc-300">
                    {simulatorState.lastOrder?.orderId || 'None received yet'}
                  </span>
                  {simulatorState.mode === 'RESTARTING'
                    ? ` · Restart failures left: ${simulatorState.restartingFailuresLeft}`
                    : ''}
                </p>
              </div>

              <button
                type="button"
                disabled={isUpdatingMode}
                onClick={handleResetSubscription}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Subscription
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Strip: Live Recent Sandbox Events */}
      <section className="vigil-glass overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <h3 className="text-xs font-medium text-zinc-200">
              Live Recent Sandbox Events (Auto-Polling 2s)
            </h3>
          </div>
          <span className="font-mono text-[11px] text-zinc-500">Latest 5 events</span>
        </div>

        {recentEvents.length === 0 ? (
          <div className="px-6 py-8 text-center font-mono text-xs text-zinc-500">
            No events recorded yet. Click &ldquo;Simulate ₹999 Payment&rdquo; above to watch live delivery.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {recentEvents.map((event) => {
              const isReplaying = replayingId === event._id;
              return (
                <div
                  key={event._id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs transition hover:bg-white/[0.03]"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge status={event.status} />
                    <span className="font-mono text-zinc-400">{formatShortId(event._id)}</span>
                    <span className="font-medium text-white">
                      {event.endpointId?.name || 'Endpoint'}
                    </span>
                    {event.payload?.orderId && (
                      <span className="font-mono text-[11px] text-zinc-500">
                        {event.payload.orderId}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-[11px] text-zinc-400">
                      Attempts: {event.attemptCount}
                      {event.lastError ? ` · ${event.lastError}` : ''}
                      {event.status === 'RETRYING' && event.nextRetryAt
                        ? ` · Retry ${formatRetryCountdown(event.nextRetryAt)}`
                        : ''}
                    </span>

                    <button
                      type="button"
                      onClick={() => setInspectedEventId(event._id)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                    >
                      <Eye className="h-3 w-3" />
                      Inspect
                    </button>

                    <button
                      type="button"
                      onClick={() => handleInlineReplay(event._id)}
                      disabled={isReplaying}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-black transition hover:bg-zinc-200 disabled:opacity-50"
                    >
                      {isReplaying ? (
                        <RefreshCw className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                      Replay
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {inspectedEventId && (
        <EventInspectorModal
          eventId={inspectedEventId}
          onClose={() => setInspectedEventId('')}
          onReplayed={loadSandboxData}
        />
      )}
    </div>
  );
}

export default SandboxPage;
