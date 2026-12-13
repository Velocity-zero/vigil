import { useEffect, useState } from 'react';
import { Server, X } from 'lucide-react';
import { API_BASE_URL } from '../services/apiClient';

const MOCK_TARGET_URL = `${API_BASE_URL}/api/simulator/mock-target`;

export function EndpointFormModal({ initialEndpoint, defaultAlertEmail, onClose, onSave }) {
  const isEditing = Boolean(initialEndpoint);

  const [name, setName] = useState(initialEndpoint?.name || '');
  const [targetUrl, setTargetUrl] = useState(initialEndpoint?.targetUrl || '');
  const [strategy, setStrategy] = useState(
    initialEndpoint?.retryPolicy?.strategy || 'EXPONENTIAL'
  );
  const [maxRetries, setMaxRetries] = useState(
    initialEndpoint?.retryPolicy?.maxRetries ?? 3
  );
  const [baseDelaySec, setBaseDelaySec] = useState(
    initialEndpoint?.retryPolicy?.baseDelaySec ?? 10
  );
  const [alertEmail, setAlertEmail] = useState(
    initialEndpoint?.alertEmail || defaultAlertEmail || ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    setName(initialEndpoint?.name || '');
    setTargetUrl(initialEndpoint?.targetUrl || '');
    setStrategy(initialEndpoint?.retryPolicy?.strategy || 'EXPONENTIAL');
    setMaxRetries(initialEndpoint?.retryPolicy?.maxRetries ?? 3);
    setBaseDelaySec(initialEndpoint?.retryPolicy?.baseDelaySec ?? 10);
    setAlertEmail(initialEndpoint?.alertEmail || defaultAlertEmail || '');
  }, [initialEndpoint, defaultAlertEmail]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage('');

    try {
      await onSave({
        name: name.trim(),
        targetUrl: targetUrl.trim(),
        retryPolicy: {
          strategy,
          maxRetries: Number(maxRetries),
          baseDelaySec: Number(baseDelaySec),
        },
        alertEmail: alertEmail.trim(),
      });
      onClose();
    } catch (error) {
      const apiDetails = error.response?.data?.details;
      const firstDetail = apiDetails?.[0]
        ? `${apiDetails[0].field}: ${apiDetails[0].message}`
        : '';
      setErrorMessage(firstDetail || error.response?.data?.error || 'Failed to save endpoint');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <div className="vigil-glass-elevated w-full max-w-lg overflow-hidden rounded-2xl text-white">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <h2 className="text-base font-semibold tracking-tight text-white">
            {isEditing ? 'Edit Endpoint' : 'Create Webhook Endpoint'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full border border-white/[0.08] bg-white/[0.03] p-1.5 text-zinc-400 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="block text-xs font-medium text-zinc-300">Endpoint Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Razorpay Payments"
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-white/30 focus:bg-white/[0.06] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-zinc-300">Target URL</label>
              <button
                type="button"
                onClick={() => setTargetUrl(MOCK_TARGET_URL)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
              >
                <Server className="h-3 w-3" />
                Use Built-in Mock Merchant Server
              </button>
            </div>
            <input
              type="url"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://example.com/webhooks/payments"
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-white placeholder-zinc-500 focus:border-white/30 focus:bg-white/[0.06] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300">Retry Strategy</label>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#121215] px-3 py-2.5 text-xs text-white focus:border-white/30 focus:outline-none"
              >
                <option value="EXPONENTIAL">EXPONENTIAL</option>
                <option value="FIXED">FIXED</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300">Max Retries (0–10)</label>
              <input
                type="number"
                min={0}
                max={10}
                required
                value={maxRetries}
                onChange={(e) => setMaxRetries(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-white focus:border-white/30 focus:bg-white/[0.06] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300">Base Delay (sec)</label>
              <input
                type="number"
                min={5}
                max={300}
                required
                value={baseDelaySec}
                onChange={(e) => setBaseDelaySec(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-white focus:border-white/30 focus:bg-white/[0.06] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300">Alert Email</label>
            <input
              type="email"
              value={alertEmail}
              onChange={(e) => setAlertEmail(e.target.value)}
              placeholder="alerts@company.com"
              className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-white placeholder-zinc-500 focus:border-white/30 focus:bg-white/[0.06] focus:outline-none"
            />
          </div>

          {errorMessage && (
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 font-mono text-xs text-rose-200">
              {errorMessage}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-full bg-white px-5 py-2 text-xs font-medium text-black transition hover:bg-zinc-200 disabled:opacity-50"
            >
              {isSaving ? 'Saving…' : isEditing ? 'Save Changes' : 'Create Endpoint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EndpointFormModal;
