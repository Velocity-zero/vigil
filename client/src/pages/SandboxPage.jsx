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
  { id: 'SERVER DOWN', modeValue: 'DOWN', label: 'SERVER DOWN (503)', description: 'Triggers exponential retry queue' },
  { id: 'RESTARTING', label: 'RESTARTING (2× 503 → 200)', description: 'Fails twice then auto-recovers' },
  { id: 'BAD REQUEST', modeValue: 'BAD_REQUEST', label: 'BAD REQUEST (400)', description: 'Non-retryable → straight to DLQ' },
  { id: 'TIMEOUT', label: 'TIMEOUT (5s Delay)', description: 'Exceeds Vigil 4s abort threshold' },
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
      <div className="border border-white/20 bg-neutral-950 p-12 text-center font-mono text-xs uppercase tracking-widest text-neutral-400">
        Initializing Live Sandbox...
      </div>
    );
  }

  const isSubscriptionActive = simulatorState.subscriptionStatus === 'ACTIVE';

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div className="border border-white/30 bg-black p-3 font-mono text-xs text-neutral-200">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Panel: Customer & Razorpay Checkout Simulator */}
        <section className="border border-white/20 bg-neutral-950 p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div className="flex items-center gap-2.5">
                <CreditCard className="h-4 w-4 text-white" />
                <h2 className="text-sm font-semibold uppercase tracking-wider">
                  Customer &amp; Razorpay Checkout
                </h2>
              </div>
              <span className="border border-white/25 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-neutral-300">
                Webhook Producer
              </span>
            </div>

            <div className="border border-white/25 bg-black p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-widest text-neutral-400">
                    Checkout Order
                  </p>
                  <h3 className="mt-1 text-lg font-semibold">PrimeStream Monthly Plan</h3>
                  <p className="mt-1 text-xs text-neutral-400">
                    Fires <span className="font-mono text-neutral-200">payment.captured</span>{' '}
                    webhook to Vigil ingest endpoint.
                  </p>
                </div>
                <div className="text-right font-mono">
                  <span className="text-2xl font-semibold">₹999</span>
                  <p className="text-[11px] text-neutral-400">/ month</p>
                </div>
              </div>
            </div>

            {endpoints.length === 0 ? (
              <div className="border border-white/20 bg-black p-4 space-y-3">
                <p className="text-xs text-neutral-300">
                  No webhook endpoints exist yet. Provision a demo endpoint wired to Vigil&apos;s built-in merchant server in one click:
                </p>
                <button
                  type="button"
                  onClick={handleAutoCreateDemoEndpoint}
                  disabled={isCreatingDemo}
                  className="inline-flex w-full items-center justify-center gap-2 border border-white bg-white px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-black transition hover:bg-neutral-200 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {isCreatingDemo ? 'Creating Demo Endpoint...' : 'Auto-Create Demo Endpoint'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-neutral-300">
                    Target Ingest Endpoint
                  </label>
                  <select
                    value={selectedEndpointId}
                    onChange={(e) => setSelectedEndpointId(e.target.value)}
                    className="mt-1.5 w-full border border-white/25 bg-black px-3 py-2 font-mono text-xs text-white focus:border-white focus:outline-none"
                  >
                    {endpoints.map((ep) => (
                      <option key={ep._id} value={ep._id}>
                        {ep.name} (/ingest/{ep.slug}){ep.isActive ? '' : ' [PAUSED]'}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedEndpoint && !selectedEndpoint.isActive && (
                  <div className="border border-white/30 bg-black p-3 font-mono text-xs text-neutral-300">
                    This endpoint is currently PAUSED and will return 404 on ingest. Activate it in the Endpoints tab or select an active endpoint.
                  </div>
                )}

                <div className="space-y-2 border border-white/15 bg-black p-3.5 text-xs">
                  <label className="flex cursor-pointer items-center gap-2.5">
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
                      className="h-3.5 w-3.5 accent-white"
                    />
                    <ShieldCheck className="h-3.5 w-3.5 text-neutral-300" />
                    <span>Sign with HMAC-SHA256</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2.5 text-neutral-300">
                    <input
                      type="checkbox"
                      checked={sendInvalidSignature}
                      onChange={(e) => setSendInvalidSignature(e.target.checked)}
                      className="h-3.5 w-3.5 accent-white"
                    />
                    <span>Send Invalid Signature (demo 401 rejection)</span>
                  </label>

                  <p className="border-t border-white/10 pt-2 font-mono text-[11px] text-neutral-400">
                    Active signature mode:{' '}
                    <span className="text-neutral-200">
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
              className="inline-flex w-full items-center justify-center gap-2 border border-white bg-white px-4 py-3 text-sm font-semibold uppercase tracking-wider text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Zap className="h-4 w-4" />
              {isSendingPayment ? 'Sending Webhook...' : 'Simulate ₹999 Payment'}
            </button>

            {ingestFeedback && (
              <div
                className={`border p-3 font-mono text-xs ${
                  ingestFeedback.ok
                    ? 'border-white/40 bg-black text-white'
                    : 'border-white bg-black text-neutral-200'
                }`}
              >
                {ingestFeedback.message}
              </div>
            )}
          </div>
        </section>

        {/* Right Panel: Merchant Server & 5 Fault Switches */}
        <section className="border border-white/20 bg-neutral-950 p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div className="flex items-center gap-2.5">
                <Server className="h-4 w-4 text-white" />
                <h2 className="text-sm font-semibold uppercase tracking-wider">
                  Merchant Server &amp; 5 Fault Switches
                </h2>
              </div>
              <span className="border border-white/25 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-neutral-300">
                Mock Target
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {FAULT_MODES.map((item) => {
                const modeKey = item.modeValue || item.id;
                const isSelected = simulatorState.mode === modeKey;

                return (
                  <button
                    key={modeKey}
                    type="button"
                    disabled={isUpdatingMode}
                    onClick={() => handleSwitchMode(modeKey)}
                    className={`flex items-center justify-between border px-4 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-white bg-white text-black'
                        : 'border-white/20 bg-black text-white hover:border-white/50'
                    }`}
                  >
                    <div>
                      <div className="font-mono text-xs font-semibold">{item.label}</div>
                      <div
                        className={`text-[11px] ${
                          isSelected ? 'text-neutral-700' : 'text-neutral-400'
                        }`}
                      >
                        {item.description}
                      </div>
                    </div>

                    <span
                      className={`font-mono text-[10px] uppercase tracking-wider ${
                        isSelected ? 'font-bold' : 'text-neutral-500'
                      }`}
                    >
                      {isSelected ? 'ACTIVE' : 'SELECT'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border border-white/25 bg-black p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                  Customer Subscription Status
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  {isSubscriptionActive ? (
                    <Unlock className="h-4 w-4 text-white" />
                  ) : (
                    <Lock className="h-4 w-4 text-neutral-400" />
                  )}
                  <span className="font-mono text-sm font-semibold">
                    {isSubscriptionActive
                      ? 'ACTIVE (Unlocked)'
                      : 'LOCKED (Payment Processing...)'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-neutral-400">
                  Last Order:{' '}
                  {simulatorState.lastOrder?.orderId || 'None received yet'}
                  {simulatorState.mode === 'RESTARTING'
                    ? ` · Restart failures left: ${simulatorState.restartingFailuresLeft}`
                    : ''}
                </p>
              </div>

              <button
                type="button"
                disabled={isUpdatingMode}
                onClick={handleResetSubscription}
                className="inline-flex items-center gap-1.5 border border-white/25 px-3 py-1.5 text-xs uppercase tracking-wider text-white transition hover:bg-white hover:text-black disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Subscription
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Strip: Live Recent Sandbox Events */}
      <section className="border border-white/20 bg-neutral-950">
        <div className="flex items-center justify-between border-b border-white/15 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
            <h3 className="text-xs font-semibold uppercase tracking-wider">
              Live Recent Sandbox Events (Auto-Polling 2s)
            </h3>
          </div>
          <span className="font-mono text-[11px] text-neutral-400">Latest 5 events</span>
        </div>

        {recentEvents.length === 0 ? (
          <div className="p-6 text-center font-mono text-xs text-neutral-400">
            No events recorded yet. Click &ldquo;Simulate ₹999 Payment&rdquo; above to watch live delivery.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {recentEvents.map((event) => {
              const isReplaying = replayingId === event._id;
              return (
                <div
                  key={event._id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge status={event.status} />
                    <span className="font-mono text-neutral-300">
                      {formatShortId(event._id)}
                    </span>
                    <span className="font-medium text-white">
                      {event.endpointId?.name || 'Endpoint'}
                    </span>
                    <span className="font-mono text-[11px] text-neutral-400">
                      {event.payload?.orderId || ''}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-[11px] text-neutral-400">
                      Attempts: {event.attemptCount}
                      {event.lastError ? ` · ${event.lastError}` : ''}
                      {event.status === 'RETRYING' && event.nextRetryAt
                        ? ` · Retry ${formatRetryCountdown(event.nextRetryAt)}`
                        : ''}
                    </span>

                    <button
                      type="button"
                      onClick={() => setInspectedEventId(event._id)}
                      className="inline-flex items-center gap-1 border border-white/25 bg-black px-2.5 py-1 text-[11px] uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
                    >
                      <Eye className="h-3 w-3" />
                      Inspect
                    </button>

                    <button
                      type="button"
                      onClick={() => handleInlineReplay(event._id)}
                      disabled={isReplaying}
                      className="inline-flex items-center gap-1 border border-white bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-black transition hover:bg-neutral-200 disabled:opacity-50"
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
