import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  Image as ImageIcon,
  Lock,
  Mail,
  Pencil,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { AutoShredWindow, EmailMessage, EncryptedEnvelope, MailboxInfo } from '../types';
import { encryptPayload, extractOtpCodes } from '../lib/crypto';
import { buildSandboxedEmailDocument } from '../lib/sanitize';

interface InboxWorkspaceProps {
  mailbox: MailboxInfo | null;
  publicDomains: string[];
  messages: EmailMessage[];
  selectedMessageId: string | null;
  selectedMessage: EmailMessage | null;
  isLoadingMailbox: boolean;
  isLoadingMessages: boolean;
  isLoadingMessageDetail: boolean;
  isSendingTest: boolean;
  sseConnected: boolean;
  darkMode: boolean;
  vaultEnabled: boolean;
  vaultLocked: boolean;
  vaultPassphrase: string | null;
  autoShred: AutoShredWindow;
  autoRefreshEnabled: boolean;
  expiryDeadline: number | null;
  error: string | null;
  onSelectMessage: (id: string) => void;
  onRefreshMessages: () => void;
  onToggleAutoRefresh: () => void;
  onQuickNewAddress: () => void;
  onSelectDomain: (domain: string) => void;
  onSetCustomAddress: (localPart: string, domain: string) => Promise<boolean>;
  onSendTestEmail: () => void;
  onDeleteMessage: (id: string) => void;
  onShredInbox: () => void;
  onOpenQr: () => void;
  onOpenNewAddress: () => void;
  onChangeAutoShred: (value: AutoShredWindow) => void;
  onExtendExpiry: () => void;
  onUnlockVault: (passphrase: string) => Promise<boolean>;
  onLockVault: () => void;
  onGoToSecurity: () => void;
}

type ReaderTab = 'rendered' | 'text' | 'headers' | 'cipher';

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function InboxWorkspace({
  mailbox,
  publicDomains,
  messages,
  selectedMessageId,
  selectedMessage,
  isLoadingMailbox,
  isLoadingMessages,
  isLoadingMessageDetail,
  isSendingTest,
  sseConnected,
  darkMode,
  vaultEnabled,
  vaultLocked,
  vaultPassphrase,
  autoShred,
  autoRefreshEnabled,
  expiryDeadline,
  error,
  onSelectMessage,
  onRefreshMessages,
  onToggleAutoRefresh,
  onQuickNewAddress,
  onSelectDomain,
  onSetCustomAddress,
  onSendTestEmail,
  onDeleteMessage,
  onShredInbox,
  onOpenQr,
  onOpenNewAddress,
  onChangeAutoShred,
  onExtendExpiry,
  onUnlockVault,
  onLockVault,
  onGoToSecurity,
}: InboxWorkspaceProps) {
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedOtp, setCopiedOtp] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [readerTab, setReaderTab] = useState<ReaderTab>('rendered');
  const [allowRemoteImages, setAllowRemoteImages] = useState(false);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [previewEnvelope, setPreviewEnvelope] = useState<EncryptedEnvelope | null>(null);
  const [encryptingPreview, setEncryptingPreview] = useState(false);

  // Inline custom username editing
  const [isEditingName, setIsEditingName] = useState(false);
  const [customNameInput, setCustomNameInput] = useState('');
  const [customDomainInput, setCustomDomainInput] = useState('');
  const [customNameError, setCustomNameError] = useState<string | null>(null);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    if (!expiryDeadline) return;
    const timer = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiryDeadline]);

  const openInlineEdit = () => {
    const currentPrefix = mailbox?.address.split('@')[0] || '';
    setCustomNameInput(currentPrefix);
    setCustomDomainInput(mailbox?.domain || publicDomains[0] || '');
    setCustomNameError(null);
    setIsEditingName(true);
  };

  const handleInlineCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomNameError(null);
    const cleaned = customNameInput.trim().toLowerCase();
    if (!/^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/.test(cleaned)) {
      setCustomNameError('Use 3–30 lowercase letters, numbers, dots, underscores, or hyphens.');
      return;
    }
    const targetDomain = customDomainInput || mailbox?.domain || publicDomains[0];
    if (!targetDomain) return;
    const ok = await onSetCustomAddress(cleaned, targetDomain);
    if (ok) {
      setIsEditingName(false);
    }
  };

  // Reset remote image allowance when switching messages
  useEffect(() => {
    setAllowRemoteImages(false);
  }, [selectedMessageId]);

  // Build AES-256-GCM envelope preview when Encrypted View tab is opened
  useEffect(() => {
    let active = true;
    if (readerTab !== 'cipher' || !selectedMessage) return;
    const keySource = vaultPassphrase || 'ephemeral-preview-key';
    setEncryptingPreview(true);
    encryptPayload(
      {
        from: selectedMessage.from,
        subject: selectedMessage.subject,
        text: selectedMessage.text,
        createdAt: selectedMessage.createdAt,
      },
      keySource
    )
      .then((env) => {
        if (active) setPreviewEnvelope(env);
      })
      .catch(() => {
        if (active) setPreviewEnvelope(null);
      })
      .finally(() => {
        if (active) setEncryptingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [readerTab, selectedMessage, vaultPassphrase]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        m.subject.toLowerCase().includes(q) ||
        m.from.address.toLowerCase().includes(q) ||
        m.from.name.toLowerCase().includes(q) ||
        m.intro.toLowerCase().includes(q)
    );
  }, [messages, searchQuery]);

  const otpCodes = useMemo(() => {
    if (!selectedMessage || vaultLocked) return [];
    const htmlPlain = selectedMessage.html
      ? selectedMessage.html
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
      : '';
    return extractOtpCodes(`${selectedMessage.subject}\n${selectedMessage.text}\n${htmlPlain}`);
  }, [selectedMessage, vaultLocked]);

  const sandboxedHtml = useMemo(() => {
    if (!selectedMessage?.html) return '';
    return buildSandboxedEmailDocument(selectedMessage.html, {
      allowRemoteImages,
      darkMode,
    });
  }, [selectedMessage?.html, allowRemoteImages, darkMode]);

  const handleCopyAddress = async () => {
    if (!mailbox?.address) return;
    try {
      await navigator.clipboard.writeText(mailbox.address);
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleCopyOtp = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedOtp(code);
      setTimeout(() => setCopiedOtp(null), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleDownloadMessage = () => {
    if (!selectedMessage) return;
    const content = [
      `From: ${selectedMessage.from.name ? `${selectedMessage.from.name} ` : ''}<${selectedMessage.from.address}>`,
      `To: <${selectedMessage.mailboxAddress}>`,
      `Subject: ${selectedMessage.subject}`,
      `Date: ${selectedMessage.createdAt}`,
      'Content-Type: text/plain; charset=UTF-8',
      '',
      selectedMessage.text || selectedMessage.intro || '',
    ].join('\r\n');

    const blob = new Blob([content], { type: 'message/rfc822' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `message-${selectedMessage.id.slice(0, 8)}.eml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    const ok = await onUnlockVault(unlockInput);
    if (!ok) {
      setUnlockError('Passphrase did not match this vault. Please try again.');
    } else {
      setUnlockInput('');
    }
  };

  return (
    <section aria-label="Temporary Encrypted Email Workspace" className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-8">
      {/* Focused Hero Header */}
      <div className="max-w-3xl">
        <h1 className="font-display balance-text text-[clamp(2rem,4vw,3.25rem)] font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
          Temporary email with optional browser-side vault encryption
        </h1>
        <p className="mt-4 text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">
          Receive verification codes and signup mail in seconds without exposing your personal address. Add optional AES-256-GCM vault protection or route your own custom domain.
        </p>
      </div>

      {/* Dominant Focal Anchor: Active Disposable Address Bar */}
      <div className="mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
        {isEditingName ? (
          <form onSubmit={handleInlineCustomSubmit} className="space-y-2.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 flex items-center bg-slate-50 dark:bg-slate-950/70 border border-blue-500 rounded-lg overflow-hidden min-h-[46px]">
                <input
                  type="text"
                  value={customNameInput}
                  onChange={(e) => setCustomNameInput(e.target.value)}
                  placeholder="myname"
                  aria-label="Custom email prefix"
                  autoFocus
                  autoComplete="off"
                  className="flex-1 min-w-0 px-3.5 py-2.5 bg-transparent font-mono text-sm sm:text-base text-slate-900 dark:text-slate-100 focus:outline-none"
                />
                <span className="font-mono text-sm text-slate-400 select-none">@</span>
                <select
                  value={customDomainInput}
                  onChange={(e) => setCustomDomainInput(e.target.value)}
                  aria-label="Select domain"
                  className="px-2.5 py-2.5 bg-transparent font-mono text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none border-l border-slate-200 dark:border-slate-800"
                >
                  {publicDomains.map((d) => (
                    <option key={d} value={d} className="dark:bg-slate-900">
                      {d}
                    </option>
                  ))}
                  {mailbox?.mode === 'custom' && !publicDomains.includes(mailbox.domain) && (
                    <option value={mailbox.domain} className="dark:bg-slate-900">
                      {mailbox.domain}
                    </option>
                  )}
                </select>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={isLoadingMailbox}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors min-h-[46px] whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  Set Address
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  aria-label="Cancel editing name"
                  className="p-2.5 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg min-h-[46px] min-w-[46px] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {customNameError && (
              <p className="text-xs text-red-700 dark:text-red-400">{customNameError}</p>
            )}
          </form>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="flex-1 min-w-0 flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg">
              {isLoadingMailbox ? (
                <div className="h-6 w-64 max-w-full bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              ) : (
                <span
                  className="font-mono text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 truncate select-all"
                  data-testid="active-email-address"
                >
                  {mailbox?.address || 'Provisioning inbox…'}
                </span>
              )}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={openInlineEdit}
                  disabled={!mailbox || isLoadingMailbox}
                  title="Edit custom name (free)"
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 min-h-[36px]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Edit name</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  disabled={!mailbox || isLoadingMailbox}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 min-h-[36px]"
                >
                  {copiedAddr ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAddr ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center flex-wrap sm:flex-nowrap gap-2 shrink-0">
              <button
                type="button"
                onClick={onQuickNewAddress}
                disabled={isLoadingMailbox}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px] disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingMailbox ? 'animate-spin' : ''}`} />
                <span>New</span>
              </button>
              <button
                type="button"
                onClick={onOpenQr}
                disabled={!mailbox}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <QrCode className="w-4 h-4" />
                <span>QR</span>
              </button>
              <button
                type="button"
                onClick={onOpenNewAddress}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <span>Custom</span>
              </button>
              <button
                type="button"
                onClick={onShredInbox}
                disabled={!mailbox}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-red-700 dark:text-red-400 border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 dark:hover:border-red-900/60 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <Trash2 className="w-4 h-4" />
                <span>Shred</span>
              </button>
            </div>
          </div>
        )}

        {/* Free Expiry Selector + Live Countdown + Auto-Refresh + Domain Switcher */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
            {publicDomains.length > 0 && mailbox?.mode === 'live' && (
              <>
                <label htmlFor="quick-domain-select" className="sr-only">
                  Switch active domain
                </label>
                <select
                  id="quick-domain-select"
                  value={mailbox.domain}
                  onChange={(e) => onSelectDomain(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 font-mono font-medium text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-xs focus:border-blue-600 focus:outline-none"
                >
                  {publicDomains.map((d) => (
                    <option key={d} value={d} className="dark:bg-slate-900">
                      @{d}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true">·</span>
              </>
            )}

            <button
              type="button"
              onClick={onToggleAutoRefresh}
              className={`font-medium transition-colors whitespace-nowrap ${
                autoRefreshEnabled
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {autoRefreshEnabled
                ? sseConnected
                  ? 'Auto-refresh: 1s Live'
                  : 'Auto-refresh: ON'
                : 'Auto-refresh: OFF'}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={vaultEnabled ? (vaultLocked ? onGoToSecurity : onLockVault) : onGoToSecurity}
              className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
            >
              {vaultEnabled ? (
                vaultLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Vault locked</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>AES-256-GCM active</span>
                  </>
                )
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Vault Lock</span>
                </>
              )}
            </button>
          </div>

          {/* Free Expiry Segmented Options (10m / 1h / 24h / Manual) + Live Countdown */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5" />
              <span>Expiry:</span>
            </span>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
              {(
                [
                  { id: '10m', label: '10m' },
                  { id: '1h', label: '1h' },
                  { id: '24h', label: '24h' },
                  { id: 'manual', label: 'Off' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeAutoShred(opt.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                    autoShred === opt.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {expiryDeadline && (
              <>
                <span className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                  {formatCountdown(expiryDeadline - nowTs)}
                </span>
                <button
                  type="button"
                  onClick={onExtendExpiry}
                  className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  Extend
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 px-4 py-3 text-sm text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg">
          {error}
        </div>
      )}

      {/* Split-Pane Inbox Workbench */}
      <div className="mt-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[480px]">
        {/* Left Message List */}
        <div className="lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                Inbox ({messages.length})
              </h2>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onRefreshMessages}
                  disabled={!mailbox || isLoadingMessages}
                  title="Refresh inbox"
                  aria-label="Refresh inbox"
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMessages ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={onSendTestEmail}
                  disabled={!mailbox || isSendingTest}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingTest ? 'Sending…' : 'Test email'}</span>
                </button>
              </div>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sender or subject"
                aria-label="Search messages"
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto subtle-scroll divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[420px] lg:max-h-[520px]">
            {isLoadingMessages && messages.length === 0 ? (
              <div className="p-4 space-y-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="space-y-2 animate-pulse">
                    <div className="h-3.5 w-2/5 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-4 w-4/5 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/60 rounded" />
                  </div>
                ))}
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <Mail className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">
                  {searchQuery ? 'No matching emails' : 'Waiting for incoming mail'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  {searchQuery
                    ? 'Try clearing your search filter to see all received messages.'
                    : 'Send an email to your address above, or trigger a local test email to check OTP detection and encryption.'}
                </p>
                {!searchQuery && (
                  <button
                    type="button"
                    onClick={onSendTestEmail}
                    disabled={!mailbox || isSendingTest}
                    className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSendingTest ? 'Sending…' : 'Send Test Email'}</span>
                  </button>
                )}
              </div>
            ) : (
              filteredMessages.map((msg) => {
                const isSelected = msg.id === selectedMessageId;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => onSelectMessage(msg.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors block ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-xs truncate ${
                          !msg.seen
                            ? 'font-semibold text-slate-900 dark:text-white'
                            : 'font-medium text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {vaultLocked ? 'Encrypted sender' : msg.from.name || msg.from.address}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {formatRelativeTime(msg.createdAt)}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-sm truncate ${
                        !msg.seen
                          ? 'font-semibold text-slate-900 dark:text-white'
                          : 'font-medium text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {vaultLocked ? '••••••••••••••••••••' : msg.subject}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {vaultLocked ? 'Unlock Vault Lock to decrypt content' : msg.intro || 'Open to read message'}
                    </p>
                    {msg.source === 'test' && !vaultLocked && (
                      <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                        Local delivery test
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Reading Pane */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
          {vaultLocked ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <form onSubmit={handleUnlockSubmit} className="w-full max-w-sm text-center">
                <Lock className="w-8 h-8 text-blue-700 dark:text-blue-400 mx-auto" />
                <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Vault Lock is active
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  Enter your passphrase to decrypt your inbox messages locally in this browser.
                </p>
                <input
                  type="password"
                  value={unlockInput}
                  onChange={(e) => setUnlockInput(e.target.value)}
                  placeholder="Enter vault passphrase"
                  className="mt-4 w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                />
                {unlockError && (
                  <p className="mt-2 text-xs text-red-700 dark:text-red-400">{unlockError}</p>
                )}
                <button
                  type="submit"
                  className="mt-3 w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors"
                >
                  Unlock Inbox
                </button>
              </form>
            </div>
          ) : !selectedMessage ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
              <ShieldCheck className="w-9 h-9 text-slate-300 dark:text-slate-700" />
              <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">
                Select an email to inspect safely
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-sm">
                HTML messages are sanitized with DOMPurify and rendered inside a restricted sandbox with remote tracking pixels blocked by default.
              </p>
            </div>
          ) : isLoadingMessageDetail ? (
            <div className="p-6 space-y-4 animate-pulse">
              <div className="h-6 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-4 w-1/3 bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-48 w-full bg-slate-100 dark:bg-slate-800/50 rounded-lg mt-6" />
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              {/* Message Header */}
              <div className="p-5 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-snug">
                    {selectedMessage.subject}
                  </h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleDownloadMessage}
                      aria-label="Download email as .eml"
                      title="Download .eml"
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMessage(selectedMessage.id)}
                      aria-label="Delete message"
                      title="Delete message"
                      className="p-2 rounded-lg text-slate-500 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-medium text-slate-900 dark:text-slate-200">
                    {selectedMessage.from.name || selectedMessage.from.address}
                  </span>
                  {selectedMessage.from.name && (
                    <span className="font-mono text-slate-500">&lt;{selectedMessage.from.address}&gt;</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {new Date(selectedMessage.createdAt).toLocaleString()}
                  </span>
                </div>

                {/* Detected OTP Code Row */}
                {otpCodes.length > 0 && (
                  <div className="mt-4 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Detected verification code
                    </span>
                    <div className="flex items-center gap-2">
                      {otpCodes.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleCopyOtp(code)}
                          className="inline-flex items-center gap-2 px-3 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md font-mono text-sm font-semibold text-blue-700 dark:text-blue-400 hover:border-blue-600 transition-colors tabular-nums"
                        >
                          <span>{code}</span>
                          {copiedOtp === code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Reader View Switcher */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    {(
                      [
                        { id: 'rendered', label: 'Safe HTML' },
                        { id: 'text', label: 'Plain Text' },
                        { id: 'headers', label: 'Headers' },
                        { id: 'cipher', label: 'Encrypted View' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setReaderTab(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          readerTab === tab.id
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {readerTab === 'rendered' && selectedMessage.html && (
                    <button
                      type="button"
                      onClick={() => setAllowRemoteImages((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{allowRemoteImages ? 'Block remote images' : 'Load remote images'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Reader Body */}
              <div className="flex-1 p-5 overflow-y-auto subtle-scroll">
                {readerTab === 'rendered' &&
                  (selectedMessage.html ? (
                    <iframe
                      title={`Sandboxed email: ${selectedMessage.subject}`}
                      sandbox=""
                      referrerPolicy="no-referrer"
                      srcDoc={sandboxedHtml}
                      className="w-full min-h-[340px] border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900"
                    />
                  ) : (
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {selectedMessage.text || selectedMessage.intro}
                    </pre>
                  ))}

                {readerTab === 'text' && (
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                    {selectedMessage.text || selectedMessage.intro || '(Empty plain-text body)'}
                  </pre>
                )}

                {readerTab === 'headers' && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {Object.entries({
                          ...selectedMessage.headers,
                          'From': selectedMessage.from.address,
                          'To': selectedMessage.mailboxAddress,
                          'Date': selectedMessage.createdAt,
                          'Content-Safety': allowRemoteImages
                            ? 'Remote images allowed by user'
                            : 'Scripts & tracking images blocked',
                        }).map(([k, v]) => (
                          <tr key={k}>
                            <th className="py-2.5 px-3.5 font-medium text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40 w-44 align-top">
                              {k}
                            </th>
                            <td className="py-2.5 px-3.5 font-mono text-slate-800 dark:text-slate-200 break-all">
                              {v}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {readerTab === 'cipher' && (
                  <div className="space-y-3">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {vaultEnabled
                        ? 'Live AES-256-GCM envelope encrypted using your active Vault Lock key derived via PBKDF2-SHA-256 (250,000 iterations).'
                        : 'Sample AES-256-GCM encryption envelope generated locally in your browser. Enable Vault Lock in the Security tab to persist encrypted storage with your own passphrase.'}
                    </p>
                    {encryptingPreview ? (
                      <div className="h-40 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
                    ) : previewEnvelope ? (
                      <pre className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                        {JSON.stringify(
                          {
                            ...previewEnvelope,
                            ciphertext:
                              previewEnvelope.ciphertext.length > 360
                                ? `${previewEnvelope.ciphertext.slice(0, 360)}… (${previewEnvelope.ciphertext.length} base64 chars)`
                                : previewEnvelope.ciphertext,
                          },
                          null,
                          2
                        )}
                      </pre>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
