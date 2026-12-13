import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FlaskConical,
  Play,
  RefreshCw,
  Webhook,
} from 'lucide-react';
import EventInspectorModal from '../components/EventInspectorModal';
import {
  StatusBadge,
  formatRetryCountdown,
  formatShortId,
  formatTimestamp,
} from '../components/StatusBadge';
import {
  fetchEndpoints,
  fetchEventStats,
  fetchEvents,
  replayEvent,
} from '../services/apiClient';

const STATUS_FILTERS = ['ALL', 'DELIVERED', 'RETRYING', 'DEAD_LETTER', 'PENDING'];

export function DashboardPage({ onNavigateTab }) {
  const [stats, setStats] = useState({
    total: 0,
    delivered: 0,
    retrying: 0,
    deadLetter: 0,
    deliveryRate: 0,
  });
  const [events, setEvents] = useState([]);
  const [endpoints, setEndpoints] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [endpointFilter, setEndpointFilter] = useState('');
  const [page, setPage] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [isLoading, setIsLoading] = useState(true);
  const [replayingEventId, setReplayingEventId] = useState('');
  const [inspectedEventId, setInspectedEventId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const loadEndpointsList = useCallback(async () => {
    try {
      const list = await fetchEndpoints();
      setEndpoints(list);
    } catch {
      // Non-blocking filter helper
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    setErrorMessage('');
    try {
      const queryParams = { page, limit: 20 };
      if (statusFilter !== 'ALL') queryParams.status = statusFilter;
      if (endpointFilter) queryParams.endpointId = endpointFilter;

      const [statsData, eventsResponse] = await Promise.all([
        fetchEventStats(),
        fetchEvents(queryParams),
      ]);

      const nextPagination = eventsResponse.pagination || {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 1,
      };
      setStats(statsData);
      setEvents(eventsResponse.events || []);
      setPagination(nextPagination);
      if (page > nextPagination.totalPages) {
        setPage(nextPagination.totalPages);
      }
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to load events');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, endpointFilter]);

  useEffect(() => {
    loadEndpointsList();
  }, [loadEndpointsList]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const intervalId = setInterval(() => {
      loadDashboardData();
    }, 3000);
    return () => clearInterval(intervalId);
  }, [autoRefresh, loadDashboardData]);

  async function handleReplayClick(eventId) {
    setReplayingEventId(eventId);
    setErrorMessage('');
    try {
      await replayEvent(eventId);
      await loadDashboardData();
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Replay request failed');
    } finally {
      setReplayingEventId('');
    }
  }

  function handleStatusChange(nextStatus) {
    setStatusFilter(nextStatus);
    setPage(1);
  }

  function handleEndpointChange(nextEndpointId) {
    setEndpointFilter(nextEndpointId);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      {/* 4 Frosted Glass KPI Stat Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="vigil-glass rounded-2xl p-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
            Total Events
          </p>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
            {stats.total}
          </p>
        </div>

        <div className="vigil-glass rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
              Delivery Rate (%)
            </p>
            <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
            {stats.deliveryRate}%
          </p>
        </div>

        <div className="vigil-glass rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
              Retrying Now
            </p>
            <span
              className={`h-2 w-2 rounded-full ${
                stats.retrying > 0 ? 'bg-amber-400 animate-pulse' : 'bg-zinc-600'
              }`}
            />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
            {stats.retrying}
          </p>
        </div>

        <div className="vigil-glass rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
              Dead-Letter Queue (DLQ)
            </p>
            <span
              className={`h-2 w-2 rounded-full ${
                stats.deadLetter > 0 ? 'bg-rose-400' : 'bg-zinc-600'
              }`}
            />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
            {stats.deadLetter}
          </p>
        </div>
      </section>

      {/* Main Events Glass Table Container */}
      <section className="vigil-glass overflow-hidden rounded-2xl">
        {/* Filter & Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
              {STATUS_FILTERS.map((statusOption) => {
                const isSelected = statusFilter === statusOption;
                return (
                  <button
                    key={statusOption}
                    type="button"
                    onClick={() => handleStatusChange(statusOption)}
                    className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                      isSelected
                        ? 'bg-white text-black'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {statusOption}
                  </button>
                );
              })}
            </div>

            <select
              value={endpointFilter}
              onChange={(e) => handleEndpointChange(e.target.value)}
              aria-label="Filter by endpoint"
              className="rounded-full border border-white/[0.08] bg-[#0c0c0e] px-3.5 py-1.5 text-xs text-zinc-200 focus:border-white/25 focus:outline-none"
            >
              <option value="">All Endpoints</option>
              {endpoints.map((ep) => (
                <option key={ep._id} value={ep._id}>
                  {ep.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            {/* Apple-style toggle switch for Auto-Refresh */}
            <button
              type="button"
              role="switch"
              aria-checked={autoRefresh}
              onClick={() => setAutoRefresh((prev) => !prev)}
              className="inline-flex items-center gap-2.5 text-xs text-zinc-300 transition hover:text-white"
            >
              <span className="font-medium">Auto-Refresh (3s)</span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                  autoRefresh
                    ? 'border-white/20 bg-white'
                    : 'border-white/[0.12] bg-white/[0.08]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
                    autoRefresh ? 'translate-x-4 bg-black' : 'translate-x-0.5 bg-zinc-400'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={loadDashboardData}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="border-b border-rose-400/20 bg-rose-500/10 px-5 py-3 font-mono text-xs text-rose-200">
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="px-6 py-16 text-center text-xs text-zinc-500">
            Loading webhook events…
          </div>
        ) : events.length === 0 ? (
          <div className="px-6 py-16 text-center">
            {statusFilter !== 'ALL' || endpointFilter ? (
              <>
                <p className="text-sm font-medium text-white">No events match the active filters</p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Switch back to ALL statuses or clear the endpoint filter to view recorded events.
                </p>
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('ALL');
                      setEndpointFilter('');
                      setPage(1);
                    }}
                    className="rounded-full bg-white px-4 py-2 text-xs font-medium text-black transition hover:bg-zinc-200"
                  >
                    Clear Filters
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-white">No webhook events found</p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Register an endpoint or trigger a simulated payment in the Live Sandbox to observe delivery and retries.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('sandbox')}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-medium text-black transition hover:bg-zinc-200"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Open Live Sandbox
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('endpoints')}
                    className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.08]"
                  >
                    <Webhook className="h-3.5 w-3.5" />
                    Manage Endpoints
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] font-medium text-zinc-500">
                  <th className="px-5 py-3.5 font-medium">Timestamp</th>
                  <th className="px-5 py-3.5 font-medium">Endpoint</th>
                  <th className="px-5 py-3.5 font-medium">Event ID</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium">Attempts</th>
                  <th className="px-5 py-3.5 font-medium">Last Error / Next Retry</th>
                  <th className="px-5 py-3.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {events.map((event) => {
                  const isReplaying = replayingEventId === event._id;
                  return (
                    <tr key={event._id} className="transition hover:bg-white/[0.03]">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-[11px] text-zinc-400">
                        {formatTimestamp(event.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-white">
                          {event.endpointId?.name || 'Unknown'}
                        </div>
                        <div className="font-mono text-[11px] text-zinc-500">
                          {event.endpointId?.slug || '—'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-zinc-300">
                        {formatShortId(event._id)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <StatusBadge status={event.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-zinc-300">
                        {event.attemptCount}
                      </td>
                      <td className="max-w-xs px-5 py-3.5 font-mono text-[11px] text-zinc-400">
                        <div className="truncate text-zinc-300">{event.lastError || '—'}</div>
                        {event.status === 'RETRYING' && event.nextRetryAt && (
                          <div className="mt-0.5 text-amber-300/80">
                            Next retry {formatRetryCountdown(event.nextRetryAt)}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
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
                            onClick={() => handleReplayClick(event._id)}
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.total > 0 && (
          <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-3.5 text-xs">
            <span className="font-mono text-zinc-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
                className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-zinc-300 transition hover:border-white/20 hover:text-white disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages}
                className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-zinc-300 transition hover:border-white/20 hover:text-white disabled:opacity-35"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {inspectedEventId && (
        <EventInspectorModal
          eventId={inspectedEventId}
          onClose={() => setInspectedEventId('')}
          onReplayed={loadDashboardData}
        />
      )}
    </div>
  );
}

export default DashboardPage;
