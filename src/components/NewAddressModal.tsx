import { useState, type FormEvent } from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { CustomDomainRecord } from '../types';

interface NewAddressModalProps {
  publicDomains: string[];
  customDomains: CustomDomainRecord[];
  isCreating: boolean;
  error: string | null;
  onCreate: (opts: { localPart?: string; domain: string; isCustomDomain: boolean }) => Promise<boolean>;
  onClose: () => void;
}

export function NewAddressModal({
  publicDomains,
  customDomains,
  isCreating,
  error,
  onCreate,
  onClose,
}: NewAddressModalProps) {
  const [prefix, setPrefix] = useState('');
  const allOptions = [
    ...publicDomains.map((d) => ({ domain: d, custom: false })),
    ...customDomains.map((c) => ({ domain: c.domain, custom: true })),
  ];
  const [selected, setSelected] = useState<string>(allOptions[0]?.domain || '');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmed = prefix.trim().toLowerCase();
    if (trimmed && !/^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])?$/.test(trimmed)) {
      setLocalError('Use 3–32 lowercase letters, numbers, dots, underscores, or hyphens.');
      return;
    }
    const target = allOptions.find((o) => o.domain === selected) || allOptions[0];
    if (!target) {
      setLocalError('No domains are currently available.');
      return;
    }
    const ok = await onCreate({
      localPart: trimmed || undefined,
      domain: target.domain,
      isCustomDomain: target.custom,
    });
    if (ok) onClose();
  };

  const handleQuickRandom = async () => {
    setLocalError(null);
    const target = allOptions.find((o) => o.domain === selected) || allOptions[0];
    if (!target) return;
    const ok = await onCreate({
      domain: target.domain,
      isCustomDomain: target.custom,
    });
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-address-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="new-address-title" className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Create temporary address
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Choose a memorable prefix or leave blank for a random alias on a public or custom domain.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="alias-prefix" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Address prefix (optional)
            </label>
            <input
              id="alias-prefix"
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="e.g. trial.signup"
              autoComplete="off"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="alias-domain" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Domain
            </label>
            <select
              id="alias-domain"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            >
              {publicDomains.map((d) => (
                <option key={`pub-${d}`} value={d}>
                  @{d} (Public relay)
                </option>
              ))}
              {customDomains.map((c) => (
                <option key={`cus-${c.id}`} value={c.domain}>
                  @{c.domain} (Custom domain)
                </option>
              ))}
            </select>
          </div>

          {(localError || error) && (
            <p className="text-sm text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2">
              {localError || error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleQuickRandom}
              disabled={isCreating}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${isCreating ? 'animate-spin' : ''}`} />
              <span>Random</span>
            </button>

            <button
              type="submit"
              disabled={isCreating}
              className="flex-1 inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isCreating ? 'Creating…' : 'Create Address'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
