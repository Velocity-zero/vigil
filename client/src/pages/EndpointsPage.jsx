import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Edit3, Plus, Power, Trash2 } from 'lucide-react';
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
      <div className="flex flex-wrap items-center justify-between gap-4 border border-white/20 bg-neutral-950 p-6">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider">Webhook Endpoints</h2>
          <p className="mt-1 text-xs text-neutral-400">
            Configure ingest routes, forwarding target URLs, retry backoff policies, and DLQ alert emails.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 border border-white bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-black transition hover:bg-neutral-200"
        >
          <Plus className="h-4 w-4" />
          Create Endpoint
        </button>
      </div>

      {errorMessage && (
        <div className="border border-white/30 bg-black p-3 font-mono text-xs text-neutral-200">
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <div className="border border-white/20 bg-neutral-950 p-12 text-center font-mono text-xs uppercase tracking-widest text-neutral-400">
          Loading endpoints...
        </div>
      ) : endpoints.length === 0 ? (
        <div className="border border-white/20 bg-neutral-950 p-12 text-center">
          <p className="text-sm font-medium text-white">No webhook endpoints registered yet</p>
          <p className="mt-1 text-xs text-neutral-400">
            Create your first endpoint or jump to the Live Sandbox to auto-provision a demo route.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 border border-white bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-black transition hover:bg-neutral-200"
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
                className="border border-white/20 bg-neutral-950 p-6 transition hover:border-white/40"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-base font-semibold">{endpoint.name}</h3>
                      <span
                        className={`border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider ${
                          endpoint.isActive
                            ? 'border-white bg-white text-black font-semibold'
                            : 'border-white/30 bg-black text-neutral-400'
                        }`}
                      >
                        {endpoint.isActive ? 'ACTIVE' : 'PAUSED'}
                      </span>
                    </div>

                    <p className="font-mono text-xs text-neutral-400 break-all">
                      Target: <span className="text-neutral-200">{endpoint.targetUrl}</span>
                    </p>

                    <p className="font-mono text-xs text-neutral-400">
                      Policy: {endpoint.retryPolicy?.strategy || 'EXPONENTIAL'} ·{' '}
                      {endpoint.retryPolicy?.maxRetries ?? 3} retries ·{' '}
                      {endpoint.retryPolicy?.baseDelaySec ?? 10}s base · Alerts:{' '}
                      {endpoint.alertEmail || 'none'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleActive(endpoint)}
                      className="inline-flex items-center gap-1.5 border border-white/25 bg-black px-3 py-1.5 text-xs uppercase tracking-wider text-white transition hover:bg-white hover:text-black disabled:opacity-50"
                    >
                      <Power className="h-3.5 w-3.5" />
                      {endpoint.isActive ? 'Pause' : 'Activate'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(endpoint)}
                      className="inline-flex items-center gap-1.5 border border-white/25 bg-black px-3 py-1.5 text-xs uppercase tracking-wider text-white transition hover:bg-white hover:text-black disabled:opacity-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-1.5 border border-white bg-black px-2 py-1">
                        <span className="font-mono text-[11px] text-neutral-200">Delete?</span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteConfirmed(endpoint._id)}
                          className="bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-black hover:bg-neutral-200"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId('')}
                          className="border border-white/25 px-2 py-0.5 text-[11px] uppercase text-neutral-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(endpoint._id)}
                        className="inline-flex items-center gap-1.5 border border-white/25 bg-black px-3 py-1.5 text-xs uppercase tracking-wider text-white transition hover:bg-white hover:text-black disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-white/15 bg-black px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <span className="mr-2 font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                      Ingest URL
                    </span>
                    <span className="font-mono text-xs text-white break-all">{ingestUrl}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyIngestUrl(endpoint)}
                    className="inline-flex items-center gap-1.5 border border-white/25 px-3 py-1 text-xs uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
                  >
                    {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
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
