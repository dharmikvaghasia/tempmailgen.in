import { useState, type FormEvent } from 'react';
import { Check, Copy, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { CustomDomainRecord } from '../types';
import { generateVerificationToken } from '../lib/crypto';
import { buildCloudflareWorkerSnippet } from '../lib/sanitize';

interface DomainsViewProps {
  publicDomains: string[];
  publicDomainsLive: boolean;
  customDomains: CustomDomainRecord[];
  webhookConfigured: boolean;
  onAddDomain: (record: CustomDomainRecord) => void;
  onUpdateDomain: (record: CustomDomainRecord) => void;
  onDeleteDomain: (id: string) => void;
  onUseDomain: (domain: string, isCustom: boolean) => void;
  onRefreshPublicDomains: () => void;
}

const DOMAIN_FORMAT_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function DomainsView({
  publicDomains,
  publicDomainsLive,
  customDomains,
  webhookConfigured,
  onAddDomain,
  onUpdateDomain,
  onDeleteDomain,
  onUseDomain,
  onRefreshPublicDomains,
}: DomainsViewProps) {
  const [domainInput, setDomainInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(customDomains[0]?.id || null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeDomain =
    customDomains.find((d) => d.id === selectedId) || customDomains[0] || null;

  const webhookUrl = `${window.location.origin}/api/inbound`;
  const workerSnippet = buildCloudflareWorkerSnippet(webhookUrl);

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleAddDomain = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const clean = domainInput.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!DOMAIN_FORMAT_RE.test(clean)) {
      setFormError('Enter a valid domain name such as mail.yourbrand.com.');
      return;
    }
    if (customDomains.some((d) => d.domain === clean)) {
      setFormError('This domain is already listed in your workspace.');
      return;
    }
    const record: CustomDomainRecord = {
      id: `dom_${Date.now()}`,
      domain: clean,
      verificationToken: generateVerificationToken(),
      addedAt: new Date().toISOString(),
      mxVerified: false,
      txtVerified: false,
      mxRecords: [],
      txtRecords: [],
    };
    onAddDomain(record);
    setSelectedId(record.id);
    setDomainInput('');
  };

  const handleVerifyDns = async (record: CustomDomainRecord) => {
    setVerifyingId(record.id);
    try {
      const res = await fetch('/api/domains/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: record.domain,
          verificationToken: record.verificationToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onUpdateDomain({
          ...record,
          lastCheckedAt: new Date().toISOString(),
          lookupNote: data.error || 'DNS verification request failed.',
        });
      } else {
        onUpdateDomain({
          ...record,
          lastCheckedAt: data.checkedAt,
          mxVerified: Boolean(data.mxVerified),
          txtVerified: Boolean(data.txtVerified),
          mxRecords: Array.isArray(data.mxRecords) ? data.mxRecords : [],
          txtRecords: Array.isArray(data.txtRecords) ? data.txtRecords : [],
          lookupNote: data.lookupNote,
        });
      }
    } catch {
      onUpdateDomain({
        ...record,
        lastCheckedAt: new Date().toISOString(),
        lookupNote: 'Unable to contact verification service. Please retry shortly.',
      });
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <section aria-label="Custom Domain Management" className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10">
      {/* Split Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <h1 className="font-display balance-text text-[clamp(1.9rem,3.5vw,2.75rem)] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
            Custom domain management &amp; live DNS verification
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
            Connect your own domain to avoid public disposable blocklists during QA testing or private sign-ups. Inspect real MX and TXT propagation directly from public DNS and deploy the included Cloudflare Worker script in minutes.
          </p>

          <form onSubmit={handleAddDomain} className="mt-6 flex flex-col sm:flex-row gap-2.5 max-w-xl">
            <input
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="mail.yourdomain.com"
              aria-label="Custom domain name"
              className="flex-1 px-4 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[44px]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Add Domain</span>
            </button>
          </form>
          {formError && (
            <p className="mt-2 text-xs text-red-700 dark:text-red-400">{formError}</p>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="relative aspect-[4/3] lg:h-full w-full rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800">
            <img
              src="/src/assets/images/custom_domain_network_1798103194465.jpg"
              alt="Precision aluminum server fins representing custom email domain routing"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Custom Domains List + DNS Config Panel */}
      <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden self-start">
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
              Your domains ({customDomains.length})
            </h2>
          </div>

          {customDomains.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-white">No custom domains yet</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Add a subdomain above to generate TXT ownership and MX routing records.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {customDomains.map((rec) => {
                const isActive = activeDomain?.id === rec.id;
                const statusLabel =
                  rec.mxVerified && rec.txtVerified
                    ? 'Verified'
                    : rec.mxVerified
                      ? 'MX active'
                      : rec.txtVerified
                        ? 'TXT verified'
                        : 'Pending DNS';
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => setSelectedId(rec.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors ${
                      isActive
                        ? 'bg-blue-50/70 dark:bg-blue-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <p className="font-mono text-sm font-medium text-slate-900 dark:text-white truncate">
                      {rec.domain}
                    </p>
                    <p
                      className={`mt-1 text-xs ${
                        rec.mxVerified && rec.txtVerified
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {statusLabel}
                      {rec.lastCheckedAt && ` · Checked ${new Date(rec.lastCheckedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* DNS Records Inspector */}
        <div className="lg:col-span-8 space-y-6">
          {activeDomain ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="font-mono text-lg font-semibold text-slate-900 dark:text-white">
                    {activeDomain.domain}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Webhook endpoint: {webhookConfigured ? 'Secret configured' : 'Set INBOUND_WEBHOOK_SECRET in server env'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleVerifyDns(activeDomain)}
                    disabled={verifyingId === activeDomain.id}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${verifyingId === activeDomain.id ? 'animate-spin' : ''}`} />
                    <span>{verifyingId === activeDomain.id ? 'Checking DNS…' : 'Verify DNS'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseDomain(activeDomain.domain, true)}
                    className="inline-flex items-center px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Create Alias
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteDomain(activeDomain.id);
                      setSelectedId(null);
                    }}
                    aria-label={`Remove ${activeDomain.domain}`}
                    className="p-2 text-slate-500 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {activeDomain.lookupNote && (
                <p className="mt-4 text-xs leading-relaxed text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/60 rounded-lg px-3.5 py-2.5">
                  {activeDomain.lookupNote}
                </p>
              )}

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[560px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-3 font-medium">Type</th>
                      <th className="py-2.5 pr-3 font-medium">Host</th>
                      <th className="py-2.5 pr-3 font-medium">Value</th>
                      <th className="py-2.5 pr-3 font-medium">Status</th>
                      <th className="py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {[
                      {
                        key: 'txt',
                        type: 'TXT',
                        host: '@',
                        value: activeDomain.verificationToken,
                        status: activeDomain.txtVerified ? 'Matched' : 'Unverified',
                        ok: activeDomain.txtVerified,
                      },
                      {
                        key: 'mx',
                        type: 'MX',
                        host: '@',
                        value: `route1.mx.cloudflare.net (priority 10)`,
                        copyValue: 'route1.mx.cloudflare.net',
                        status: activeDomain.mxVerified
                          ? `${activeDomain.mxRecords.length} found`
                          : 'Unverified',
                        ok: activeDomain.mxVerified,
                      },
                      {
                        key: 'spf',
                        type: 'TXT',
                        host: '@',
                        value: 'v=spf1 include:_spf.mx.cloudflare.net ~all',
                        status: 'Recommended',
                        ok: false,
                      },
                      {
                        key: 'dmarc',
                        type: 'TXT',
                        host: '_dmarc',
                        value: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${activeDomain.domain}`,
                        status: 'Recommended',
                        ok: false,
                      },
                    ].map((row) => (
                      <tr key={row.key}>
                        <td className="py-3 pr-3 font-mono font-semibold text-slate-900 dark:text-white">
                          {row.type}
                        </td>
                        <td className="py-3 pr-3 font-mono text-slate-600 dark:text-slate-400">
                          {row.host}
                        </td>
                        <td className="py-3 pr-3 font-mono text-slate-800 dark:text-slate-200 break-all">
                          {row.value}
                        </td>
                        <td
                          className={`py-3 pr-3 whitespace-nowrap ${
                            row.ok
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {row.status}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => copyText(row.copyValue || row.value, row.key)}
                            className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                          >
                            {copiedKey === row.key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedKey === row.key ? 'Copied' : 'Copy'}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Cloudflare Email Worker snippet */}
              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Cloudflare Email Worker routing script
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Forwards incoming emails securely to <span className="font-mono">{webhookUrl}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(workerSnippet, 'worker')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'worker' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'worker' ? 'Copied' : 'Copy Script'}</span>
                  </button>
                </div>
                <pre className="mt-3 p-4 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-lg font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-300 overflow-x-auto subtle-scroll">
                  {workerSnippet}
                </pre>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                How custom domain routing works
              </h3>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 list-decimal list-inside">
                <li>Add your domain or dedicated subdomain (recommended: <span className="font-mono text-slate-900 dark:text-slate-200">mail.yourdomain.com</span>).</li>
                <li>Publish the generated TXT verification record and MX routing entries at your DNS provider.</li>
                <li>Run live DNS verification directly from this panel to confirm propagation.</li>
                <li>Set <span className="font-mono text-slate-900 dark:text-slate-200">INBOUND_WEBHOOK_SECRET</span> in your server environment and deploy the Cloudflare Worker script.</li>
              </ol>
            </div>
          )}

          {/* Public Relay Domains */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Public disposable relay domains
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {publicDomainsLive
                    ? 'Active MX-verified domains ready for instant external reception.'
                    : 'Relay temporarily unavailable; showing local sandbox domain.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshPublicDomains}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh list</span>
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {publicDomains.map((domain) => (
                <div key={domain} className="py-3 flex items-center justify-between gap-3">
                  <span className="font-mono text-sm text-slate-900 dark:text-slate-200">@{domain}</span>
                  <button
                    type="button"
                    onClick={() => onUseDomain(domain, false)}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    Use domain
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
