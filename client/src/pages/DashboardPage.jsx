import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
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
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-white/20 bg-neutral-950 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-neutral-400">
            <span>Total Events</span>
            <Activity className="h-4 w-4 text-white" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold">{stats.total}</p>
        </div>

        <div className="border border-white/20 bg-neutral-950 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-neutral-400">
            <span>Delivery Rate (%)</span>
            <CheckCircle2 className="h-4 w-4 text-white" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold">{stats.deliveryRate}%</p>
        </div>

        <div className="border border-white/20 bg-neutral-950 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-neutral-400">
            <span>Retrying Now</span>
            <RefreshCw className="h-4 w-4 text-white" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold">{stats.retrying}</p>
        </div>

        <div className="border border-white/20 bg-neutral-950 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-neutral-400">
            <span>Dead-Letter Queue (DLQ)</span>
            <AlertTriangle className="h-4 w-4 text-white" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold">{stats.deadLetter}</p>
        </div>
      </section>

      <section className="border border-white/20 bg-neutral-950">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((statusOption) => (
              <button
                key={statusOption}
                type="button"
                onClick={() => handleStatusChange(statusOption)}
                className={`border px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition ${
                  statusFilter === statusOption
                    ? 'border-white bg-white text-black font-semibold'
                    : 'border-white/20 bg-black text-neutral-300 hover:border-white/50'
                }`}
              >
                {statusOption}
              </button>
            ))}

            <select
              value={endpointFilter}
              onChange={(e) => handleEndpointChange(e.target.value)}
              aria-label="Filter by endpoint"
              className="border border-white/25 bg-black px-3 py-1 text-xs text-white focus:border-white focus:outline-none"
            >
              <option value="">All Endpoints</option>
              {endpoints.map((ep) => (
                <option key={ep._id} value={ep._id}>
                  {ep.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((prev) => !prev)}
              className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition ${
                autoRefresh
                  ? 'border-white bg-white text-black'
                  : 'border-white/25 bg-black text-neutral-300 hover:border-white'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoRefresh ? 'bg-black animate-pulse' : 'bg-neutral-500'
                }`}
              />
              Auto-Refresh (3s): {autoRefresh ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={loadDashboardData}
              className="inline-flex items-center gap-1.5 border border-white/25 bg-black px-3 py-1.5 text-xs uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="border-b border-white/15 bg-black px-4 py-3 font-mono text-xs text-neutral-200">
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="p-12 text-center font-mono text-xs uppercase tracking-widest text-neutral-400">
            Loading webhook events...
          </div>
        ) : events.length === 0 ? (
          <div className="p-12 text-center">
            {statusFilter !== 'ALL' || endpointFilter ? (
              <>
                <p className="text-sm font-medium text-white">No events match the active filters</p>
                <p className="mt-1 text-xs text-neutral-400">
                  Try switching back to ALL statuses or clearing the endpoint filter.
                </p>
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('ALL');
                      setEndpointFilter('');
                      setPage(1);
                    }}
                    className="border border-white bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-black transition hover:bg-neutral-200"
                  >
                    Clear Filters
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-white">No webhook events found</p>
                <p className="mt-1 text-xs text-neutral-400">
                  Create an endpoint or trigger a simulated payment in the Live Sandbox to see live ingest and retries.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('sandbox')}
                    className="inline-flex items-center gap-2 border border-white bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-black transition hover:bg-neutral-200"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Open Live Sandbox
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('endpoints')}
                    className="inline-flex items-center gap-2 border border-white/25 bg-black px-4 py-2 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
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
                <tr className="border-b border-white/15 bg-black font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Endpoint</th>
                  <th className="px-4 py-3">Event ID</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3">Last Error / Next Retry</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {events.map((event) => {
                  const isReplaying = replayingEventId === event._id;
                  return (
                    <tr key={event._id} className="transition hover:bg-white/[0.03]">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-neutral-300">
                        {formatTimestamp(event.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">
                          {event.endpointId?.name || 'Unknown'}
                        </div>
                        <div className="font-mono text-[11px] text-neutral-400">
                          {event.endpointId?.slug || '—'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-neutral-300">
                        {formatShortId(event._id)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={event.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono">
                        {event.attemptCount}
                      </td>
                      <td className="max-w-xs px-4 py-3 font-mono text-[11px] text-neutral-300">
                        <div className="truncate">{event.lastError || '—'}</div>
                        {event.status === 'RETRYING' && event.nextRetryAt && (
                          <div className="text-neutral-400">
                            Next retry {formatRetryCountdown(event.nextRetryAt)}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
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
                            onClick={() => handleReplayClick(event._id)}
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.total > 0 && (
          <div className="flex items-center justify-between border-t border-white/15 px-4 py-3 text-xs">
            <span className="font-mono text-neutral-400">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
                className="inline-flex items-center gap-1 border border-white/25 px-2.5 py-1 uppercase tracking-wider transition hover:bg-white hover:text-black disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages}
                className="inline-flex items-center gap-1 border border-white/25 px-2.5 py-1 uppercase tracking-wider transition hover:bg-white hover:text-black disabled:opacity-40"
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
