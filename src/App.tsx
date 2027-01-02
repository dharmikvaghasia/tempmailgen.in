import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActivePage,
  AutoShredWindow,
  CustomDomainRecord,
  EmailMessage,
  EncryptedEnvelope,
  MailboxInfo,
} from './types';
import { type GuideArticle } from './data/content';
import { type PlatformLanding } from './data/platformLandings';
import { getPagePath, getRouteMeta, buildStructuredDataJson, parseRoute } from './lib/routes';
import { initGa4, trackPageView } from './lib/analytics';
import { computeFingerprint, decryptPayload, encryptPayload } from './lib/crypto';
import { Header } from './components/Header';
import { InboxWorkspace } from './components/InboxWorkspace';
import { HomeEditorial } from './components/HomeEditorial';
import { DomainsView } from './components/DomainsView';
import { SecurityVaultView } from './components/SecurityVaultView';
import { ContactPageView, FaqPageView, GuidesView, LegalPageView } from './components/GuidesAndLegal';
import { Footer } from './components/Footer';
import { QrModal } from './components/QrModal';
import { NewAddressModal } from './components/NewAddressModal';
import { PlatformLandingView } from './components/PlatformLandingView';

const STORAGE_THEME_KEY = 'tempmailgen-theme';
const STORAGE_DOMAINS_KEY = 'tempmailgen-custom-domains';
const STORAGE_VAULT_KEY = 'tempmailgen-vault-envelope';
const STORAGE_VAULT_FP_KEY = 'tempmailgen-vault-fingerprint';
const STORAGE_AUTOSHRED_KEY = 'tempmailgen-autoshred';

const SHRED_MS: Record<AutoShredWindow, number | null> = {
  manual: null,
  '10m': 10 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
};

export default function App() {
  // Appearance
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failure
    }
  }, [darkMode]);

  // Navigation & Modals (initialized from clean path-based URLs; supports legacy ?page= redirect)
  const initialRouteRef = useRef<ReturnType<typeof parseRoute> | null>(null);
  if (!initialRouteRef.current) {
    try {
      initialRouteRef.current = parseRoute(window.location.pathname, window.location.search);
    } catch {
      initialRouteRef.current = { page: 'home', article: null, platform: null, legacyRedirectPath: null, notFound: false };
    }
  }
  const [activePage, setActivePage] = useState<ActivePage>(() => initialRouteRef.current!.page);
  const [activeArticle, setActiveArticle] = useState<GuideArticle | null>(() => initialRouteRef.current!.article);
  const [activePlatform, setActivePlatform] = useState<PlatformLanding | null>(() => initialRouteRef.current!.platform);

  // Initialize GA4 once (only activates when VITE_GA4_MEASUREMENT_ID is configured)
  useEffect(() => {
    initGa4();
  }, []);

  // Support browser back/forward buttons with clean URLs
  useEffect(() => {
    const onPopState = () => {
      const next = parseRoute(window.location.pathname, window.location.search);
      setActivePage(next.page);
      setActiveArticle(next.article);
      setActivePlatform(next.platform);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Sync clean URL, document title, meta description, canonical, OG tags, and GA4 page_view
  const isFirstRouteSyncRef = useRef(true);
  useEffect(() => {
    const nextPath = getPagePath(activePage, activeArticle, activePlatform);
    const meta = getRouteMeta(activePage, activeArticle, undefined, activePlatform);
    try {
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (isFirstRouteSyncRef.current) {
        isFirstRouteSyncRef.current = false;
        if (currentFull !== nextPath) {
          window.history.replaceState(null, '', nextPath);
        }
      } else if (window.location.pathname !== nextPath || window.location.search) {
        window.history.pushState(null, '', nextPath);
      }
    } catch {
      // Ignore history failure in restricted iframes
    }

    document.title = meta.title;
    const setMeta = (selector: string, attr: 'content' | 'href', value: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        const linkMatch = selector.match(/^link\[rel="([^"]+)"\]$/);
        const metaMatch = selector.match(/^meta\[(name|property)="([^"]+)"\]$/);
        if (linkMatch) {
          el = document.createElement('link');
          el.setAttribute('rel', linkMatch[1]);
        } else if (metaMatch) {
          el = document.createElement('meta');
          el.setAttribute(metaMatch[1], metaMatch[2]);
        } else {
          return;
        }
        document.head.appendChild(el);
      }
      el.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', 'content', meta.description);
    setMeta('meta[name="keywords"]', 'content', meta.keywords);
    setMeta('meta[property="og:title"]', 'content', meta.title);
    setMeta('meta[property="og:description"]', 'content', meta.description);
    setMeta('meta[property="og:type"]', 'content', meta.ogType);
    setMeta('meta[property="og:url"]', 'content', meta.canonical);
    setMeta('meta[name="twitter:title"]', 'content', meta.title);
    setMeta('meta[name="twitter:description"]', 'content', meta.description);
    setMeta('meta[name="twitter:url"]', 'content', meta.canonical);
    setMeta('link[rel="canonical"]', 'href', meta.canonical);

    const schemaDocument = new DOMParser().parseFromString(
      buildStructuredDataJson(activePage, activeArticle, undefined, activePlatform),
      'text/html'
    );
    document.head.querySelectorAll('script[type="application/ld+json"]').forEach((script) => script.remove());
    schemaDocument.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
      document.head.appendChild(script.cloneNode(true));
    });

    trackPageView(nextPath, meta.title);
  }, [activePage, activeArticle, activePlatform]);

  const [showQrModal, setShowQrModal] = useState(false);
  const [showNewAddressModal, setShowNewAddressModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  // Domains
  const [publicDomains, setPublicDomains] = useState<string[]>([]);
  const [publicDomainsLive, setPublicDomainsLive] = useState(false);
  const [customDomains, setCustomDomains] = useState<CustomDomainRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_DOMAINS_KEY);
      return raw ? (JSON.parse(raw) as CustomDomainRecord[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOMAINS_KEY, JSON.stringify(customDomains));
    } catch {
      // Ignore
    }
  }, [customDomains]);

  // Active mailbox session (kept strictly in React memory)
  const [mailbox, setMailbox] = useState<MailboxInfo | null>(null);
  const [messages, setMessages] = useState<EmailMessage[]>([]);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [selectedMessageDetail, setSelectedMessageDetail] = useState<EmailMessage | null>(null);
  const [isLoadingMailbox, setIsLoadingMailbox] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isCreatingMailbox, setIsCreatingMailbox] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Auto-shred & live expiry countdown (default 1 hour free!)
  const [autoShred, setAutoShred] = useState<AutoShredWindow>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AUTOSHRED_KEY) as AutoShredWindow | null;
      return saved && saved in SHRED_MS ? saved : '1h';
    } catch {
      return '1h';
    }
  });
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(true);
  const [expiryDeadline, setExpiryDeadline] = useState<number | null>(() => {
    const ms = SHRED_MS['1h'];
    return ms ? Date.now() + ms : null;
  });

  // Client-side AES-256-GCM Vault Lock
  const [vaultEnvelope, setVaultEnvelope] = useState<EncryptedEnvelope | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_VAULT_KEY);
      return raw ? (JSON.parse(raw) as EncryptedEnvelope) : null;
    } catch {
      return null;
    }
  });
  const [keyFingerprint, setKeyFingerprint] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_VAULT_FP_KEY);
    } catch {
      return null;
    }
  });
  const [vaultPassphrase, setVaultPassphrase] = useState<string | null>(null);
  const vaultEnabled = Boolean(vaultEnvelope);
  const vaultLocked = vaultEnabled && !vaultPassphrase;

  const persistEncryptedVault = useCallback(
    async (msgs: EmailMessage[], passphrase: string) => {
      const env = await encryptPayload({ messages: msgs, updatedAt: new Date().toISOString() }, passphrase);
      setVaultEnvelope(env);
      try {
        localStorage.setItem(STORAGE_VAULT_KEY, JSON.stringify(env));
      } catch {
        // Ignore quota failure
      }
    },
    []
  );

  // Fetch public relay domains
  const fetchDomains = useCallback(async (force = false) => {
    try {
      const res = await fetch(`/api/domains${force ? '?refresh=1' : ''}`);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.domains) ? data.domains : [];
        setPublicDomains(list);
        setPublicDomainsLive(Boolean(data.live));
        return list as string[];
      }
    } catch {
      // Handled gracefully
    }
    return [];
  }, []);

  // Provision mailbox
  const createMailbox = useCallback(
    async (opts?: { localPart?: string; domain?: string; avoidDomain?: string; isCustomDomain?: boolean }): Promise<boolean> => {
      setIsCreatingMailbox(true);
      setIsLoadingMailbox(true);
      setInboxError(null);
      setModalError(null);

      try {
        const res = await fetch('/api/mailbox/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(opts || {}),
        });
        const data = await res.json();
        if (!res.ok) {
          const msg = data.error || 'Unable to create mailbox.';
          setModalError(msg);
          setInboxError(msg);
          return false;
        }
        setMailbox(data as MailboxInfo);
        setMessages([]);
        setSelectedMessageId(null);
        setSelectedMessageDetail(null);
        showToast(`New address: ${data.address}`);
        return true;
      } catch {
        const msg = 'Unable to connect to mail service. Please retry.';
        setModalError(msg);
        setInboxError(msg);
        return false;
      } finally {
        setIsCreatingMailbox(false);
        setIsLoadingMailbox(false);
      }
    },
    [showToast]
  );

  // Boot once
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    (async () => {
      await fetchDomains();
      await createMailbox();
    })();
  }, [fetchDomains, createMailbox]);

  // Fetch messages for current mailbox (preserving local test emails when stateless edge KV is optional)
  const refreshMessages = useCallback(async (silent = false) => {
    if (!mailbox) return;
    if (!silent) setIsLoadingMessages(true);
    try {
      const res = await fetch('/api/mailbox/messages', {
        headers: { Authorization: `Bearer ${mailbox.sessionId}` },
      });
      if (res.ok) {
        const data = await res.json();
        const incoming = Array.isArray(data.messages) ? (data.messages as EmailMessage[]) : [];
        setMessages((prev) => {
          const incomingIds = new Set(incoming.map((m) => m.id));
          const preservedTests = prev.filter((m) => m.source === 'test' && !incomingIds.has(m.id));
          const merged = [...preservedTests, ...incoming].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          if (vaultPassphrase && merged.length !== prev.length) {
            persistEncryptedVault(merged, vaultPassphrase).catch(() => {});
          }
          return merged;
        });
      }
    } catch {
      // Transient network error ignored on manual/background poll
    } finally {
      if (!silent) setIsLoadingMessages(false);
    }
  }, [mailbox, vaultPassphrase, persistEncryptedVault]);

  // Real-time delivery: uses SSE on Express server, automatically switches to fast polling on Cloudflare Pages
  useEffect(() => {
    if (!mailbox?.sessionId || !autoRefreshEnabled) {
      setSseConnected(false);
      return;
    }

    let pollTimer: number | undefined;
    let closed = false;
    const source = new EventSource(`/api/mailbox/stream?session=${encodeURIComponent(mailbox.sessionId)}`);

    const startPolling = (intervalMs: number) => {
      if (closed || pollTimer !== undefined) return;
      setSseConnected(true);
      pollTimer = window.setInterval(() => {
        refreshMessages(true);
      }, Math.max(2000, intervalMs));
    };

    source.addEventListener('connected', () => {
      setSseConnected(true);
    });

    source.addEventListener('mode', (ev) => {
      try {
        const info = JSON.parse((ev as MessageEvent).data) as { mode?: string; intervalMs?: number };
        if (info.mode === 'poll') {
          source.close();
          startPolling(info.intervalMs || 2500);
        }
      } catch {
        source.close();
        startPolling(2500);
      }
    });

    source.addEventListener('new-message', (ev) => {
      try {
        const msg = JSON.parse((ev as MessageEvent).data) as EmailMessage;
        setMessages((prev) => {
          if (prev.some((item) => item.id === msg.id)) return prev;
          const next = [msg, ...prev];
          if (vaultPassphrase) {
            persistEncryptedVault(next, vaultPassphrase).catch(() => {});
          }
          return next;
        });
        showToast(`New email: ${msg.subject}`);
      } catch {
        // Ignore malformed SSE frame
      }
    });

    source.onerror = () => {
      if (!closed && pollTimer === undefined) {
        source.close();
        startPolling(3000);
      }
    };

    return () => {
      closed = true;
      source.close();
      if (pollTimer !== undefined) window.clearInterval(pollTimer);
      setSseConnected(false);
    };
  }, [mailbox?.sessionId, autoRefreshEnabled, showToast, vaultPassphrase, persistEncryptedVault, refreshMessages]);

  // Load full message detail when selected
  const handleSelectMessage = useCallback(
    async (id: string) => {
      setSelectedMessageId(id);
      const localMatch = messages.find((m) => m.id === id);
      if (localMatch) {
        setSelectedMessageDetail(localMatch);
      }
      if (!mailbox || localMatch?.source === 'test' || localMatch?.source === 'webhook') {
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, seen: true } : m)));
        return;
      }
      setIsLoadingDetail(true);
      try {
        const res = await fetch(`/api/mailbox/messages/${encodeURIComponent(id)}`, {
          headers: { Authorization: `Bearer ${mailbox.sessionId}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.message) {
            setSelectedMessageDetail(data.message as EmailMessage);
            setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, seen: true } : m)));
          }
        }
      } catch {
        // Keep preview if detail call fails
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [mailbox, messages]
  );

  // Send clearly labeled local test email
  const handleSendTestEmail = useCallback(async () => {
    if (!mailbox) return;
    setIsSendingTest(true);
    try {
      const res = await fetch('/api/mailbox/test-deliver', {
        method: 'POST',
        headers: { Authorization: `Bearer ${mailbox.sessionId}` },
      });
      if (res.ok) {
        const data = await res.json();
        const msg = data.message as EmailMessage;
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [msg, ...prev]));
        setSelectedMessageId(msg.id);
        setSelectedMessageDetail(msg);
      } else {
        showToast('Could not deliver test email. Try refreshing your inbox.');
      }
    } catch {
      showToast('Network error delivering test email.');
    } finally {
      setIsSendingTest(false);
    }
  }, [mailbox, showToast]);

  // Delete single message
  const handleDeleteMessage = useCallback(
    async (id: string) => {
      if (!mailbox) return;
      setMessages((prev) => {
        const next = prev.filter((m) => m.id !== id);
        if (vaultPassphrase) persistEncryptedVault(next, vaultPassphrase).catch(() => {});
        return next;
      });
      if (selectedMessageId === id) {
        setSelectedMessageId(null);
        setSelectedMessageDetail(null);
      }
      await fetch(`/api/mailbox/messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${mailbox.sessionId}` },
      }).catch(() => {});
      showToast('Message deleted');
    },
    [mailbox, selectedMessageId, vaultPassphrase, persistEncryptedVault, showToast]
  );

  // Shred entire inbox and create fresh address on a different short domain
  const handleShredInbox = useCallback(async () => {
    const prevDomain = mailbox?.domain;
    if (mailbox) {
      await fetch('/api/mailbox', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${mailbox.sessionId}` },
      }).catch(() => {});
    }
    setMessages([]);
    setSelectedMessageId(null);
    setSelectedMessageDetail(null);
    await createMailbox({ avoidDomain: prevDomain });
    showToast('Previous inbox shredded. Fresh address issued.');
  }, [mailbox, createMailbox, showToast]);

  // Reset expiry deadline whenever mailbox changes or expiry window updates
  useEffect(() => {
    const windowMs = SHRED_MS[autoShred];
    setExpiryDeadline(windowMs ? Date.now() + windowMs : null);
  }, [autoShred, mailbox?.sessionId]);

  // Auto-shred entire mailbox when countdown reaches zero
  useEffect(() => {
    if (!expiryDeadline || !mailbox) return;
    const interval = setInterval(() => {
      if (Date.now() >= expiryDeadline) {
        clearInterval(interval);
        handleShredInbox();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [expiryDeadline, mailbox, handleShredInbox]);

  const handleChangeAutoShred = (value: AutoShredWindow) => {
    setAutoShred(value);
    const windowMs = SHRED_MS[value];
    setExpiryDeadline(windowMs ? Date.now() + windowMs : null);
    try {
      localStorage.setItem(STORAGE_AUTOSHRED_KEY, value);
    } catch {
      // Ignore
    }
    showToast(value === 'manual' ? 'Auto-expiry turned off' : `Expiry set to ${value}`);
  };

  const handleExtendExpiry = () => {
    const windowMs = SHRED_MS[autoShred];
    if (!windowMs) return;
    setExpiryDeadline(Date.now() + windowMs);
    showToast(`Timer extended by ${autoShred}`);
  };

  // Vault actions
  const handleEnableVault = async (passphrase: string) => {
    const fp = await computeFingerprint(passphrase);
    await persistEncryptedVault(messages, passphrase);
    setKeyFingerprint(fp);
    setVaultPassphrase(passphrase);
    try {
      localStorage.setItem(STORAGE_VAULT_FP_KEY, fp);
    } catch {
      // Ignore
    }
    showToast('Vault Lock enabled');
  };

  const handleLockVault = () => {
    if (vaultPassphrase) {
      persistEncryptedVault(messages, vaultPassphrase).catch(() => {});
    }
    setVaultPassphrase(null);
    setSelectedMessageDetail(null);
    showToast('Vault locked');
  };

  const handleUnlockVault = async (passphrase: string): Promise<boolean> => {
    if (!vaultEnvelope) return false;
    try {
      const payload = await decryptPayload<{ messages?: EmailMessage[] }>(vaultEnvelope, passphrase);
      setVaultPassphrase(passphrase);
      if (Array.isArray(payload.messages) && messages.length === 0 && payload.messages.length > 0) {
        setMessages(payload.messages);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleDisableVault = () => {
    setVaultEnvelope(null);
    setVaultPassphrase(null);
    setKeyFingerprint(null);
    try {
      localStorage.removeItem(STORAGE_VAULT_KEY);
      localStorage.removeItem(STORAGE_VAULT_FP_KEY);
    } catch {
      // Ignore
    }
    showToast('Vault Lock disabled');
  };

  const handleImportDecryptedMessages = (imported: EmailMessage[]) => {
    setMessages((prev) => {
      const seenIds = new Set(prev.map((m) => m.id));
      const merged = [...prev];
      for (const msg of imported) {
        if (!seenIds.has(msg.id)) {
          merged.push(msg);
          seenIds.add(msg.id);
        }
      }
      return merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    });
    if (imported[0]) {
      setSelectedMessageId(imported[0].id);
      setSelectedMessageDetail(imported[0]);
    }
    setActivePage('home');
    setActivePlatform(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      <Header
        activePage={activePage}
        onNavigate={(page) => {
          setActivePage(page);
          setActivePlatform(null);
          if (page !== 'guides') setActiveArticle(null);
        }}
        onNewAddress={() => {
          setModalError(null);
          setShowNewAddressModal(true);
        }}
      />

      <main className="flex-1">
        {activePage === 'home' && (
          <>
            <div id="live-inbox">
              <InboxWorkspace
                mailbox={mailbox}
                publicDomains={publicDomains}
                messages={messages}
                selectedMessageId={selectedMessageId}
                selectedMessage={selectedMessageDetail}
                isLoadingMailbox={isLoadingMailbox}
                isLoadingMessages={isLoadingMessages}
                isLoadingMessageDetail={isLoadingDetail}
                isSendingTest={isSendingTest}
                sseConnected={sseConnected}
                darkMode={darkMode}
                vaultEnabled={vaultEnabled}
                vaultLocked={vaultLocked}
                vaultPassphrase={vaultPassphrase}
                autoShred={autoShred}
                autoRefreshEnabled={autoRefreshEnabled}
                expiryDeadline={expiryDeadline}
                error={inboxError}
                onSelectMessage={handleSelectMessage}
                onRefreshMessages={() => {
                  refreshMessages(false);
                }}
                onToggleAutoRefresh={() => {
                  setAutoRefreshEnabled((prev) => {
                    const next = !prev;
                    showToast(next ? 'Auto-refresh enabled (1s live)' : 'Auto-refresh paused');
                    return next;
                  });
                }}
                onQuickNewAddress={() => createMailbox({ avoidDomain: mailbox?.domain })}
                onSelectDomain={(domain) => createMailbox({ domain })}
                onSetCustomAddress={(localPart, domain) =>
                  createMailbox({
                    localPart,
                    domain,
                    isCustomDomain: customDomains.some((c) => c.domain === domain),
                  })
                }
                onSendTestEmail={handleSendTestEmail}
                onDeleteMessage={handleDeleteMessage}
                onShredInbox={handleShredInbox}
                onOpenQr={() => setShowQrModal(true)}
                onOpenNewAddress={() => {
                  setModalError(null);
                  setShowNewAddressModal(true);
                }}
                onChangeAutoShred={handleChangeAutoShred}
                onExtendExpiry={handleExtendExpiry}
                onUnlockVault={handleUnlockVault}
                onLockVault={handleLockVault}
                onGoToSecurity={() => {
                  setActivePage('security');
                  setActivePlatform(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
            {activePlatform ? (
              <PlatformLandingView platform={activePlatform} />
            ) : (
              <HomeEditorial
                onNavigate={(page) => {
                  setActivePlatform(null);
                  setActivePage(page);
                }}
                onOpenArticle={(article) => {
                  setActiveArticle(article);
                  setActivePage('guides');
                  setActivePlatform(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
          </>
        )}

        {activePage === 'domains' && (
          <DomainsView
            publicDomains={publicDomains}
            publicDomainsLive={publicDomainsLive}
            customDomains={customDomains}
            webhookConfigured={Boolean(mailbox?.webhookConfigured)}
            onAddDomain={(rec) => setCustomDomains((prev) => [rec, ...prev])}
            onUpdateDomain={(rec) =>
              setCustomDomains((prev) => prev.map((item) => (item.id === rec.id ? rec : item)))
            }
            onDeleteDomain={(id) =>
              setCustomDomains((prev) => prev.filter((item) => item.id !== id))
            }
            onUseDomain={async (domain, isCustom) => {
              const ok = await createMailbox({ domain, isCustomDomain: isCustom });
              if (ok) {
                setActivePage('home');
                setActivePlatform(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            onRefreshPublicDomains={() => {
              fetchDomains(true).then(() => showToast('Public domain list refreshed'));
            }}
          />
        )}

        {activePage === 'security' && (
          <SecurityVaultView
            messages={messages}
            vaultEnabled={vaultEnabled}
            vaultLocked={vaultLocked}
            keyFingerprint={keyFingerprint}
            vaultPassphrase={vaultPassphrase}
            onEnableVault={handleEnableVault}
            onLockVault={handleLockVault}
            onUnlockVault={handleUnlockVault}
            onDisableVault={handleDisableVault}
            onImportDecryptedMessages={handleImportDecryptedMessages}
          />
        )}

        {activePage === 'guides' && (
          <GuidesView activeArticle={activeArticle} onSelectArticle={setActiveArticle} />
        )}

        {activePage === 'faq' && <FaqPageView />}

        {(activePage === 'privacy' ||
          activePage === 'terms' ||
          activePage === 'cookies' ||
          activePage === 'about') && <LegalPageView docKey={activePage} />}

        {activePage === 'contact' && <ContactPageView />}
      </main>

      <Footer
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((prev) => !prev)}
        onNavigate={setActivePage}
      />

      {showQrModal && mailbox && (
        <QrModal address={mailbox.address} onClose={() => setShowQrModal(false)} />
      )}

      {showNewAddressModal && (
        <NewAddressModal
          publicDomains={publicDomains}
          customDomains={customDomains}
          isCreating={isCreatingMailbox}
          error={modalError}
          onCreate={createMailbox}
          onClose={() => setShowNewAddressModal(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-sm font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
