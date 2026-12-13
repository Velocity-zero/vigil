import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Edit3, Plus, Trash2 } from 'lucide-react';
import EndpointFormModal from '../components/EndpointFormModal';
import { useAuth } from '../context/AuthContext';
import {
  API_BASE_URL,
  createEndpoint,
  deleteEndpoint,
  fetchEndpoints,
  updateEndpoint,
} from '../services/apiClient';

export function EndpointsPage() {
  const { user } = useAuth();
  const [endpoints, setEndpoints] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEndpoint, setEditingEndpoint] = useState(null);
  const [copiedId, setCopiedId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [busyEndpointId, setBusyEndpointId] = useState('');

  const loadEndpoints = useCallback(async () => {
    setErrorMessage('');
    try {
      const list = await fetchEndpoints();
      setEndpoints(list);
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to fetch endpoints');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEndpoints();
  }, [loadEndpoints]);

  async function handleSaveEndpoint(formData) {
    if (editingEndpoint) {
      await updateEndpoint(editingEndpoint._id, formData);
    } else {
      await createEndpoint(formData);
    }
    await loadEndpoints();
  }

  async function handleToggleActive(endpoint) {
    setBusyEndpointId(endpoint._id);
    setErrorMessage('');
    try {
      await updateEndpoint(endpoint._id, { isActive: !endpoint.isActive });
      await loadEndpoints();
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to update endpoint status');
    } finally {
      setBusyEndpointId('');
    }
  }

  async function handleDeleteConfirmed(endpointId) {
    setBusyEndpointId(endpointId);
    setErrorMessage('');
    try {
      await deleteEndpoint(endpointId);
      setConfirmDeleteId('');
      await loadEndpoints();
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Failed to delete endpoint');
    } finally {
      setBusyEndpointId('');
    }
  }

  async function handleCopyIngestUrl(endpoint) {
    const ingestUrl = `${API_BASE_URL}/ingest/${endpoint.slug}`;
    try {
      await navigator.clipboard.writeText(ingestUrl);
      setCopiedId(endpoint._id);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  function openCreateModal() {
    setEditingEndpoint(null);
    setIsModalOpen(true);
  }

  function openEditModal(endpoint) {
    setEditingEndpoint(endpoint);
    setIsModalOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="vigil-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-white">Webhook Endpoints</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Manage ingest routes, forwarding targets, retry backoff policies, and dead-letter alert emails.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-black transition hover:bg-zinc-200"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Endpoint
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-200">
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <div className="vigil-glass rounded-2xl px-6 py-16 text-center text-xs text-zinc-500">
          Loading endpoints…
        </div>
      ) : endpoints.length === 0 ? (
        <div className="vigil-glass rounded-2xl px-6 py-16 text-center">
          <p className="text-sm font-medium text-white">No webhook endpoints registered yet</p>
          <p className="mt-1.5 text-xs text-zinc-400">
            Create your first endpoint or jump to the Live Sandbox to auto-provision a demo route.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-black transition hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Create First Endpoint
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {endpoints.map((endpoint) => {
            const ingestUrl = `${API_BASE_URL}/ingest/${endpoint.slug}`;
            const isCopied = copiedId === endpoint._id;
            const isBusy = busyEndpointId === endpoint._id;
            const isConfirmingDelete = confirmDeleteId === endpoint._id;

            return (
              <div
                key={endpoint._id}
                className="vigil-glass rounded-2xl p-6 transition hover:border-white/[0.14]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-semibold tracking-tight text-white">
                        {endpoint.name}
                      </h3>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                          endpoint.isActive
                            ? 'border-white/[0.08] bg-white/[0.04] text-zinc-100'
                            : 'border-white/[0.07] bg-white/[0.02] text-zinc-500'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            endpoint.isActive ? 'bg-emerald-400' : 'bg-zinc-500'
                          }`}
                        />
                        {endpoint.isActive ? 'ACTIVE' : 'PAUSED'}
                      </span>
                    </div>

                    <p className="font-mono text-xs text-zinc-400 break-all">
                      Target: <span className="text-zinc-200">{endpoint.targetUrl}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-500">
                      <span className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2.5 py-0.5 text-zinc-300">
                        {endpoint.retryPolicy?.strategy || 'EXPONENTIAL'} ·{' '}
                        {endpoint.retryPolicy?.maxRetries ?? 3} retries ·{' '}
                        {endpoint.retryPolicy?.baseDelaySec ?? 10}s base
                      </span>
                      <span>Alerts: {endpoint.alertEmail || 'none'}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Smooth Apple-style Active/Paused toggle switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={endpoint.isActive}
                      disabled={isBusy}
                      onClick={() => handleToggleActive(endpoint)}
                      className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
                    >
                      <span>{endpoint.isActive ? 'Pause' : 'Activate'}</span>
                      <span
                        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition ${
                          endpoint.isActive
                            ? 'border-white/20 bg-white'
                            : 'border-white/[0.12] bg-white/[0.08]'
                        }`}
                      >
                        <span
                          className={`inline-block h-2.5 w-2.5 rounded-full transition-transform ${
                            endpoint.isActive
                              ? 'translate-x-3.5 bg-black'
                              : 'translate-x-0.5 bg-zinc-400'
                          }`}
                        />
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(endpoint)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white disabled:opacity-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 py-1">
                        <span className="text-[11px] font-medium text-rose-200">Delete?</span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteConfirmed(endpoint._id)}
                          className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-black hover:bg-zinc-200"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId('')}
                          className="rounded-full px-2 py-0.5 text-[11px] text-zinc-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(endpoint._id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {/* Recessed Ingest URL Code Bar */}
                <div className="vigil-well mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <span className="mr-2.5 text-[11px] font-medium text-zinc-500">
                      Ingest URL
                    </span>
                    <span className="font-mono text-xs text-zinc-200 break-all">{ingestUrl}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyIngestUrl(endpoint)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                  >
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {isCopied ? 'Copied' : 'Copy URL'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <EndpointFormModal
          initialEndpoint={editingEndpoint}
          defaultAlertEmail={user?.email}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveEndpoint}
        />
      )}
    </div>
  );
}

export default EndpointsPage;
