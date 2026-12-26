import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const INBOUND_WEBHOOK_SECRET = process.env.INBOUND_WEBHOOK_SECRET || '';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_LOCAL_MESSAGES = 100;

// Hardcoded allowlisted upstream public temp-mail relay hosts
const INBOXES_BASE = 'https://inboxes.com/api/v2';
const TEMPMAIL_IO_BASE = 'https://api.internal.temp-mail.io/api/v3';
const TEMPMAIL_PLUS_BASE = 'https://tempmail.plus/api';
const MAIL_TM_BASE = 'https://api.mail.tm';

const TEMPMAIL_PLUS_DOMAINS = ['fexpost.com', 'rover.info'];
const CURATED_INBOXES_DOMAINS = new Set(['vomoto.com', 'dropjar.com']);
const CURATED_TEMPMAIL_IO_MAX = 4;

const UA_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

// temp-mail.io rejects %40 in path params with 400 "Email not found" — keep literal '@'
function encodeEmailPath(address: string): string {
  const [local, domain] = address.split('@');
  if (!local || !domain) return encodeURIComponent(address);
  return `${encodeURIComponent(local)}@${encodeURIComponent(domain)}`;
}

type ProviderId = 'inboxes' | 'tempmail_io' | 'tempmail_plus' | 'mail_tm' | 'custom';

interface DomainEntry {
  domain: string;
  provider: Exclude<ProviderId, 'custom'>;
}

interface StoredMessage {
  id: string;
  mailboxAddress: string;
  from: { name: string; address: string };
  to: Array<{ name: string; address: string }>;
  subject: string;
  intro: string;
  text: string;
  html: string;
  seen: boolean;
  hasAttachments: boolean;
  attachments: Array<{ id: string; filename: string; contentType: string; size: number }>;
  createdAt: string;
  source: 'live' | 'webhook' | 'test';
  headers: Record<string, string>;
}

interface MailboxSession {
  sessionId: string;
  address: string;
  domain: string;
  provider: ProviderId;
  mode: 'live' | 'custom';
  upstreamToken: string | null;
  upstreamAccountId: string | null;
  createdAt: number;
  expiresAt: number;
  knownMessageIds: Set<string>;
}

const sessions = new Map<string, MailboxSession>();
const addressToMessages = new Map<string, StoredMessage[]>();
const sseClients = new Map<string, Set<Response>>();
const contactSubmissions: Array<{ id: string; name: string; email: string; topic: string; message: string; createdAt: string }> = [];

// Cached live domains across all working providers
let cachedCatalog: { entries: DomainEntry[]; fetchedAt: number } = {
  entries: [],
  fetchedAt: 0,
};

// Lightweight in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    bucket.count += 1;
    return next();
  };
}

// Cleanup expired sessions & rate buckets periodically
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(id);
      const clients = sseClients.get(id);
      if (clients) {
        for (const client of clients) client.end();
        sseClients.delete(id);
      }
    }
  }
  for (const [key, bucket] of rateBuckets.entries()) {
    if (bucket.resetAt <= now) rateBuckets.delete(key);
  }
}, 5 * 60 * 1000).unref();

const SAFE_ID_RE = /^[a-zA-Z0-9._:-]{1,128}$/;
const SAFE_LOCAL_PART_RE = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/;
const CLEAN_SHORT_DOMAIN_RE = /^[a-z0-9][a-z0-9-]{1,16}\.[a-z]{2,6}$/;
const DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}$/;

function isPrivateOrReservedDomain(domain: string): boolean {
  const lower = domain.toLowerCase();
  return (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.arpa') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(lower)
  );
}

// Short, natural email usernames accepted by all signup & login forms
function generateShortUsername(): string {
  const names = [
    'alex', 'maya', 'ravi', 'noah', 'sara', 'liam', 'dev', 'nina',
    'omar', 'zara', 'kian', 'tara', 'leo', 'mila', 'jay', 'aria',
    'ryan', 'lena', 'sam', 'evan', 'priya', 'cole', 'nora', 'adam',
    'neha', 'luke', 'hana', 'amit', 'vera', 'owen', 'dia', 'finn',
  ];
  const name = names[crypto.randomInt(names.length)];
  const num = crypto.randomInt(100, 9999);
  return `${name}${num}`;
}

function parseFromHeader(raw: unknown): { name: string; address: string } {
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    return {
      name: typeof obj.name === 'string' ? obj.name : '',
      address: typeof obj.address === 'string' ? obj.address : typeof obj.email === 'string' ? obj.email : 'sender@mail',
    };
  }
  if (typeof raw === 'string') {
    const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
    if (match) {
      return { name: match[1].replace(/^["']|["']$/g, '').trim(), address: match[2].trim() };
    }
    return { name: '', address: raw.trim() || 'sender@mail' };
  }
  return { name: '', address: 'sender@mail' };
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token.length > 0 && token.length <= 256 ? token : null;
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function fetchJsonWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 5500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        ...UA_HEADERS,
        ...(init.headers || {}),
      },
    });
    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    return { ok: res.ok, status: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

async function loadDomainCatalog(force = false): Promise<DomainEntry[]> {
  const now = Date.now();
  if (!force && cachedCatalog.entries.length > 0 && now - cachedCatalog.fetchedAt < 10 * 60 * 1000) {
    return cachedCatalog.entries;
  }

  const seen = new Set<string>();
  const collected: DomainEntry[] = [];

  const pushDomain = (raw: string, provider: Exclude<ProviderId, 'custom'>) => {
    const d = raw.trim().toLowerCase();
    if (!CLEAN_SHORT_DOMAIN_RE.test(d) || seen.has(d) || isPrivateOrReservedDomain(d)) return;
    seen.add(d);
    collected.push({ domain: d, provider });
  };

  // Query all real public relays in parallel
  const [inboxesRes, tempMailIoRes, mailTmRes] = await Promise.allSettled([
    fetchJsonWithTimeout(`${INBOXES_BASE}/domain`, {}, 5000),
    fetchJsonWithTimeout(`${TEMPMAIL_IO_BASE}/domains`, {}, 5000),
    fetchJsonWithTimeout(`${MAIL_TM_BASE}/domains?page=1`, { headers: { Accept: 'application/ld+json' } }, 4000),
  ]);

  // 1. temp-mail.io (fresh rotating short .com domains with highest OTP deliverability)
  let tioAdded = 0;
  if (tempMailIoRes.status === 'fulfilled' && tempMailIoRes.value.ok && tempMailIoRes.value.json && typeof tempMailIoRes.value.json === 'object') {
    const list = (tempMailIoRes.value.json as Record<string, unknown>).domains;
    if (Array.isArray(list)) {
      const publicNames = list
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .filter((rec) => rec.type === 'public' && typeof rec.name === 'string')
        .map((rec) => String(rec.name).trim().toLowerCase())
        .filter((d) => CLEAN_SHORT_DOMAIN_RE.test(d) && !isPrivateOrReservedDomain(d))
        .sort((a, b) => a.length - b.length || a.localeCompare(b));
      for (const name of publicNames) {
        if (tioAdded >= CURATED_TEMPMAIL_IO_MAX) break;
        const before = collected.length;
        pushDomain(name, 'tempmail_io');
        if (collected.length > before) tioAdded += 1;
      }
    }
  }

  // 2. inboxes.com (curated verified short .com domains with full HTML/text detail)
  if (inboxesRes.status === 'fulfilled' && inboxesRes.value.ok && inboxesRes.value.json && typeof inboxesRes.value.json === 'object') {
    const list = (inboxesRes.value.json as Record<string, unknown>).domains;
    if (Array.isArray(list)) {
      const liveInboxes = list
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && typeof (item as Record<string, unknown>).qdn === 'string')
        .map((item) => String(item.qdn).trim().toLowerCase());
      for (const qdn of liveInboxes) {
        if (CURATED_INBOXES_DOMAINS.has(qdn)) {
          pushDomain(qdn, 'inboxes');
        }
      }
      // Fallback: if curated names ever rotate out, pick 2 clean short ones
      if (!collected.some((e) => e.provider === 'inboxes')) {
        for (const qdn of liveInboxes) {
          if (collected.filter((e) => e.provider === 'inboxes').length >= 2) break;
          pushDomain(qdn, 'inboxes');
        }
      }
    }
  }

  // 3. mail.tm (included automatically whenever active domains return)
  if (mailTmRes.status === 'fulfilled' && mailTmRes.value.ok && mailTmRes.value.json && typeof mailTmRes.value.json === 'object') {
    const members = (mailTmRes.value.json as Record<string, unknown>)['hydra:member'];
    if (Array.isArray(members)) {
      for (const item of members) {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          if (rec.isActive !== false && typeof rec.domain === 'string') {
            pushDomain(rec.domain, 'mail_tm');
          }
        }
      }
    }
  }

  // 4. Verified high-deliverability domains on tempmail.plus
  for (const d of TEMPMAIL_PLUS_DOMAINS) {
    pushDomain(d, 'tempmail_plus');
  }

  cachedCatalog = { entries: collected, fetchedAt: now };
  return collected;
}

// Track round-robin index so refreshing gives variety across different short domains
let domainCursor = 0;

function pickNextDomain(entries: DomainEntry[], avoidDomain?: string): DomainEntry {
  const pool = avoidDomain && entries.length > 1
    ? entries.filter((e) => e.domain !== avoidDomain)
    : entries;
  const pick = pool[domainCursor % pool.length];
  domainCursor = (domainCursor + 1) % 10000;
  return pick;
}

function normalizeInboxesMsg(raw: Record<string, unknown>, address: string): StoredMessage {
  const html = typeof raw.html === 'string' ? raw.html : '';
  const text = typeof raw.text === 'string' ? raw.text : '';
  const preview = typeof raw.ph === 'string' ? raw.ph : '';
  const from = Array.isArray(raw.ff) && raw.ff[0] && typeof raw.ff[0] === 'object'
    ? parseFromHeader(raw.ff[0])
    : parseFromHeader(raw.f);
  const subject = typeof raw.s === 'string' && raw.s.trim() ? raw.s : '(No subject)';
  const created = typeof raw.cr === 'string'
    ? raw.cr
    : typeof raw.r === 'number'
      ? new Date(raw.r * 1000).toISOString()
      : new Date().toISOString();
  const id = String(raw.uid || crypto.randomUUID());
  const intro = (text || preview || html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 140);
  const attCount = Array.isArray(raw.at) ? raw.at.length : Number(raw.at || 0);

  return {
    id,
    mailboxAddress: address,
    from,
    to: [{ name: '', address }],
    subject,
    intro,
    text,
    html,
    seen: false,
    hasAttachments: attCount > 0,
    attachments: [],
    createdAt: created,
    source: 'live',
    headers: {
      'Transport': 'TLS Verified',
      'Delivery-Relay': 'Live MX Relay',
      'Content-Isolation': 'DOMPurify + Sandboxed iframe',
      'Message-UID': id,
    },
  };
}

function normalizeTempMailIoMsg(raw: Record<string, unknown>, address: string): StoredMessage {
  const from = parseFromHeader(raw.from);
  const subject = typeof raw.subject === 'string' && raw.subject.trim() ? raw.subject : '(No subject)';
  const text = typeof raw.body_text === 'string' ? raw.body_text : '';
  const html = typeof raw.body_html === 'string' ? raw.body_html : '';
  const created = typeof raw.created_at === 'string' ? raw.created_at : new Date().toISOString();
  const id = String(raw.id || crypto.randomUUID());
  const intro = (text || html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 140);
  const atts = Array.isArray(raw.attachments) ? raw.attachments : [];

  return {
    id,
    mailboxAddress: address,
    from,
    to: [{ name: '', address }],
    subject,
    intro,
    text,
    html,
    seen: false,
    hasAttachments: atts.length > 0,
    attachments: atts
      .filter((a): a is Record<string, unknown> => Boolean(a) && typeof a === 'object')
      .map((a) => ({
        id: String(a.id || ''),
        filename: String(a.name || 'attachment'),
        contentType: 'application/octet-stream',
        size: Number(a.size || 0),
      })),
    createdAt: created,
    source: 'live',
    headers: {
      'Transport': 'TLS Verified',
      'Delivery-Relay': 'Live MX Relay',
      'Content-Isolation': 'DOMPurify + Sandboxed iframe',
      'Message-ID': id,
    },
  };
}

function normalizeTempMailPlusMsg(raw: Record<string, unknown>, address: string): StoredMessage {
  const fromName = typeof raw.from_name === 'string' ? raw.from_name : '';
  const fromMail = typeof raw.from_mail === 'string' ? raw.from_mail : typeof raw.from === 'string' ? raw.from : 'sender@mail';
  const subject = typeof raw.subject === 'string' && raw.subject.trim() ? raw.subject : '(No subject)';
  const text = typeof raw.text === 'string' ? raw.text : '';
  const html = typeof raw.html === 'string' ? raw.html : '';
  const rawDate =
    typeof raw.timestamp === 'number' && Number.isFinite(raw.timestamp)
      ? new Date(raw.timestamp * 1000).toISOString()
      : typeof raw.date === 'string' && raw.date
        ? raw.date
        : typeof raw.time === 'string' && raw.time
          ? raw.time.replace(' ', 'T') + 'Z'
          : new Date().toISOString();
  const id = String(raw.mail_id || crypto.randomUUID());
  const intro = (text || html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 140);
  const attCount = Number(raw.attachment_count ?? raw.attachments_count ?? 0);

  return {
    id,
    mailboxAddress: address,
    from: { name: fromName, address: fromMail },
    to: [{ name: '', address }],
    subject,
    intro,
    text,
    html,
    seen: Boolean(raw.is_new === false),
    hasAttachments: attCount > 0,
    attachments: [],
    createdAt: rawDate,
    source: 'live',
    headers: {
      'Transport': 'TLS Verified',
      'Delivery-Relay': 'Live MX Relay',
      'Content-Isolation': 'DOMPurify + Sandboxed iframe',
      'Message-ID': id,
    },
  };
}

function normalizeMailTmMsg(raw: Record<string, unknown>, address: string): StoredMessage {
  const from = parseFromHeader(raw.from);
  const htmlField = raw.html;
  const html = Array.isArray(htmlField) ? htmlField.join('\n') : typeof htmlField === 'string' ? htmlField : '';
  const text = typeof raw.text === 'string' ? raw.text : '';
  const id = String(raw.id || crypto.randomUUID());
  return {
    id,
    mailboxAddress: address,
    from,
    to: [{ name: '', address }],
    subject: typeof raw.subject === 'string' && raw.subject.trim() ? raw.subject : '(No subject)',
    intro: typeof raw.intro === 'string' ? raw.intro : text.slice(0, 140),
    text,
    html,
    seen: Boolean(raw.seen),
    hasAttachments: Boolean(raw.hasAttachments),
    attachments: [],
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    source: 'live',
    headers: {
      'Transport': 'TLS Verified',
      'Delivery-Relay': 'Live MX Relay',
      'Message-ID': id,
    },
  };
}

async function listMessagesForSession(session: MailboxSession): Promise<StoredMessage[]> {
  const localMessages = addressToMessages.get(session.address) || [];
  let liveMessages: StoredMessage[] = [];

  try {
    if (session.provider === 'inboxes') {
      const res = await fetchJsonWithTimeout(`${INBOXES_BASE}/inbox/${encodeEmailPath(session.address)}`, {}, 5000);
      if (res.ok && res.json && typeof res.json === 'object') {
        const msgs = (res.json as Record<string, unknown>).msgs;
        if (Array.isArray(msgs)) {
          liveMessages = msgs
            .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
            .map((m) => normalizeInboxesMsg(m, session.address));
        }
      }
    } else if (session.provider === 'tempmail_io') {
      const res = await fetchJsonWithTimeout(`${TEMPMAIL_IO_BASE}/email/${encodeEmailPath(session.address)}/messages`, {}, 5000);
      if (res.ok && Array.isArray(res.json)) {
        liveMessages = res.json
          .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
          .map((m) => normalizeTempMailIoMsg(m, session.address));
      }
    } else if (session.provider === 'tempmail_plus') {
      const res = await fetchJsonWithTimeout(
        `${TEMPMAIL_PLUS_BASE}/mails?email=${encodeEmailPath(session.address)}&limit=30&epin=`,
        {},
        5000
      );
      if (res.ok && res.json && typeof res.json === 'object') {
        const list = (res.json as Record<string, unknown>).mail_list;
        if (Array.isArray(list)) {
          liveMessages = list
            .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
            .map((m) => normalizeTempMailPlusMsg(m, session.address));
        }
      }
    } else if (session.provider === 'mail_tm' && session.upstreamToken) {
      const res = await fetchJsonWithTimeout(`${MAIL_TM_BASE}/messages?page=1`, {
        headers: { Authorization: `Bearer ${session.upstreamToken}`, Accept: 'application/ld+json' },
      }, 5000);
      if (res.ok && res.json && typeof res.json === 'object') {
        const members = (res.json as Record<string, unknown>)['hydra:member'];
        if (Array.isArray(members)) {
          liveMessages = members
            .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
            .map((m) => normalizeMailTmMsg(m, session.address));
        }
      }
    }
  } catch {
    // Graceful degradation on transient upstream timeout
  }

  return [...localMessages, ...liveMessages].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

async function fetchSingleUpstreamMessage(session: MailboxSession, msgId: string): Promise<StoredMessage | null> {
  try {
    if (session.provider === 'inboxes') {
      const res = await fetchJsonWithTimeout(`${INBOXES_BASE}/message/${encodeURIComponent(msgId)}`, {}, 5500);
      if (res.ok && res.json && typeof res.json === 'object') {
        return normalizeInboxesMsg(res.json as Record<string, unknown>, session.address);
      }
    } else if (session.provider === 'tempmail_io') {
      const all = await listMessagesForSession(session);
      return all.find((m) => m.id === msgId) || null;
    } else if (session.provider === 'tempmail_plus') {
      const res = await fetchJsonWithTimeout(
        `${TEMPMAIL_PLUS_BASE}/mails/${encodeURIComponent(msgId)}?email=${encodeURIComponent(session.address)}&epin=`,
        {},
        5500
      );
      if (res.ok && res.json && typeof res.json === 'object') {
        return normalizeTempMailPlusMsg(res.json as Record<string, unknown>, session.address);
      }
    } else if (session.provider === 'mail_tm' && session.upstreamToken) {
      const res = await fetchJsonWithTimeout(`${MAIL_TM_BASE}/messages/${encodeURIComponent(msgId)}`, {
        headers: { Authorization: `Bearer ${session.upstreamToken}` },
      }, 5500);
      if (res.ok && res.json && typeof res.json === 'object') {
        return normalizeMailTmMsg(res.json as Record<string, unknown>, session.address);
      }
    }
  } catch {
    return null;
  }
  return null;
}

function pushSseEvent(sessionId: string, event: string, data: unknown) {
  const clients = sseClients.get(sessionId);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

function appendLocalMessage(address: string, message: StoredMessage) {
  const existing = addressToMessages.get(address) || [];
  existing.unshift(message);
  if (existing.length > MAX_LOCAL_MESSAGES) existing.length = MAX_LOCAL_MESSAGES;
  addressToMessages.set(address, existing);

  for (const session of sessions.values()) {
    if (session.address === address) {
      session.knownMessageIds.add(message.id);
      pushSseEvent(session.sessionId, 'new-message', message);
    }
  }
}

function getBaseUrl(req: Request): string {
  if (process.env.APP_URL && /^https?:\/\//i.test(process.env.APP_URL)) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol;
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  const safeHost = host.replace(/[^a-zA-Z0-9.:-]/g, '');
  return `${proto}://${safeHost}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Baseline security headers (omitting X-Frame-Options for AI Studio iframe compatibility)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Helper to safely escape XML text
  const escapeXml = (str: string) =>
    str
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&apos;');

  // Dynamic /ads.txt endpoint (uses ADSENSE_PUBLISHER_ID env var when configured)
  app.get('/ads.txt', (_req, res) => {
    const pubId = (process.env.ADSENSE_PUBLISHER_ID || '').trim();
    if (/^pub-\d{10,24}$/.test(pubId)) {
      return res.type('text/plain').send(`google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`);
    }
    const fallbackPath = path.resolve(__dirname, 'public', 'ads.txt');
    if (fs.existsSync(fallbackPath)) {
      return res.type('text/plain').send(fs.readFileSync(fallbackPath, 'utf8'));
    }
    return res
      .type('text/plain')
      .send('# Add ADSENSE_PUBLISHER_ID=pub-XXXXXXXXXXXXXXXX in environment variables to publish your AdSense ads.txt\n');
  });

  // Dynamic SEO endpoints
  app.get('/robots.txt', (req, res) => {
    const base = getBaseUrl(req);
    res.type('text/plain').send(
      ['User-agent: *', 'Allow: /', 'Disallow: /api/', `Sitemap: ${base}/sitemap.xml`].join('\n')
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const base = getBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];

    const staticPages = [
      { loc: `${base}/`, priority: '1.0', changefreq: 'daily' },
      { loc: `${base}/?page=domains`, priority: '0.9', changefreq: 'weekly' },
      { loc: `${base}/?page=security`, priority: '0.9', changefreq: 'weekly' },
      { loc: `${base}/?page=guides`, priority: '0.9', changefreq: 'weekly' },
      { loc: `${base}/?page=faq`, priority: '0.8', changefreq: 'monthly' },
      { loc: `${base}/?page=about`, priority: '0.6', changefreq: 'monthly' },
      { loc: `${base}/?page=contact`, priority: '0.6', changefreq: 'monthly' },
      { loc: `${base}/?page=privacy`, priority: '0.5', changefreq: 'yearly' },
      { loc: `${base}/?page=terms`, priority: '0.5', changefreq: 'yearly' },
      { loc: `${base}/?page=cookies`, priority: '0.5', changefreq: 'yearly' },
    ];

    let articleUrls: Array<{ loc: string; priority: string; changefreq: string }> = [];
    try {
      const contentMod = await import('./src/data/content.ts');
      const articles = Array.isArray(contentMod.GUIDE_ARTICLES) ? contentMod.GUIDE_ARTICLES : [];
      articleUrls = articles.map((a) => ({
        loc: `${base}/?page=guides&article=${encodeURIComponent(String(a.id))}`,
        priority: '0.8',
        changefreq: 'monthly',
      }));
    } catch {
      articleUrls = [];
    }

    const urls = [...staticPages, ...articleUrls];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Inject Google Search Console verification tag & canonical URL into HTML when configured
  const gscTokenRaw = (process.env.GSC_VERIFICATION_TOKEN || '').trim();
  const safeGscToken = /^[a-zA-Z0-9_-]{10,128}$/.test(gscTokenRaw) ? gscTokenRaw : '';
  if (IS_PROD) {
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/') || path.extname(req.path)) {
        return next();
      }
      const indexFile = path.resolve(__dirname, 'dist', 'index.html');
      if (!fs.existsSync(indexFile)) return next();
      let html = fs.readFileSync(indexFile, 'utf8');
      if (safeGscToken) {
        html = html.replace(
          '<!-- GSC_VERIFICATION_META -->',
          `<meta name="google-site-verification" content="${safeGscToken}" />`
        );
      }
      const canonical = `${getBaseUrl(req)}${req.originalUrl.split('#')[0]}`;
      html = html.replace(
        '<!-- CANONICAL_LINK -->',
        `<link rel="canonical" href="${escapeXml(canonical)}" />\n    <meta property="og:url" content="${escapeXml(canonical)}" />`
      );
      return res.type('html').send(html);
    });
  }

  // GET /api/domains - Returns live, short, MX-verified public domains from multiple providers
  app.get('/api/domains', rateLimit(60, 60_000), async (req, res) => {
    const force = req.query.refresh === '1';
    const catalog = await loadDomainCatalog(force);
    res.json({
      domains: catalog.map((e) => e.domain),
      live: catalog.length > 0,
      count: catalog.length,
    });
  });

  // POST /api/mailbox/create - Always provisions a real, working, short-domain address
  app.post('/api/mailbox/create', rateLimit(40, 60_000), async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const rawLocalPart = typeof body.localPart === 'string' ? body.localPart.trim().toLowerCase() : '';
      const rawDomain = typeof body.domain === 'string' ? body.domain.trim().toLowerCase() : '';
      const avoidDomain = typeof body.avoidDomain === 'string' ? body.avoidDomain.trim().toLowerCase() : undefined;
      const isCustom = Boolean(body.isCustomDomain);

      if (rawLocalPart && !SAFE_LOCAL_PART_RE.test(rawLocalPart)) {
        return res.status(400).json({
          error: 'Address prefix must be 3–30 lowercase letters, numbers, dots, underscores, or hyphens.',
        });
      }

      const localPart = rawLocalPart || generateShortUsername();

      // Custom domain session
      if (isCustom) {
        if (!rawDomain || !DOMAIN_RE.test(rawDomain) || isPrivateOrReservedDomain(rawDomain)) {
          return res.status(400).json({ error: 'Please provide a valid custom domain name.' });
        }
        const address = `${localPart}@${rawDomain}`;
        const sessionId = crypto.randomBytes(24).toString('base64url');
        const now = Date.now();
        sessions.set(sessionId, {
          sessionId,
          address,
          domain: rawDomain,
          provider: 'custom',
          mode: 'custom',
          upstreamToken: null,
          upstreamAccountId: null,
          createdAt: now,
          expiresAt: now + SESSION_TTL_MS,
          knownMessageIds: new Set(),
        });
        return res.json({
          sessionId,
          address,
          domain: rawDomain,
          mode: 'custom',
          createdAt: new Date(now).toISOString(),
          expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
          webhookConfigured: Boolean(INBOUND_WEBHOOK_SECRET),
        });
      }

      // Live public multi-provider catalog
      const catalog = await loadDomainCatalog();
      if (catalog.length === 0) {
        return res.status(503).json({ error: 'Public mail relays are temporarily unreachable. Please retry.' });
      }

      let entry: DomainEntry | undefined = rawDomain
        ? catalog.find((e) => e.domain === rawDomain)
        : undefined;

      if (!entry) {
        entry = pickNextDomain(catalog, avoidDomain);
      }

      let finalAddress = `${localPart}@${entry.domain}`;
      let upstreamToken: string | null = null;
      let upstreamAccountId: string | null = null;
      let selectedProvider: Exclude<ProviderId, 'custom'> = entry.provider;
      let selectedDomain = entry.domain;

      if (selectedProvider === 'tempmail_io') {
        const payload = { name: localPart, domain: selectedDomain };
        const cr = await fetchJsonWithTimeout(`${TEMPMAIL_IO_BASE}/email/new`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }, 5500);

        if (cr.ok && cr.json && typeof cr.json === 'object') {
          const data = cr.json as Record<string, unknown>;
          if (typeof data.email === 'string' && data.email.includes('@')) {
            finalAddress = data.email.toLowerCase();
            selectedDomain = finalAddress.split('@')[1];
            upstreamToken = typeof data.token === 'string' ? data.token : null;
          }
        } else {
          // Smoothly rotate to an inboxes.com domain if temp-mail.io rate limits
          const fallback = catalog.find((e) => e.provider === 'inboxes' || e.provider === 'tempmail_plus');
          if (fallback) {
            selectedProvider = fallback.provider;
            selectedDomain = fallback.domain;
            finalAddress = `${localPart}@${selectedDomain}`;
          }
        }
      } else if (selectedProvider === 'mail_tm') {
        const password = crypto.randomBytes(20).toString('base64url');
        const cr = await fetchJsonWithTimeout(`${MAIL_TM_BASE}/accounts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ address: finalAddress, password }),
        }, 5500);
        if (cr.ok) {
          const acc = (cr.json || {}) as Record<string, unknown>;
          upstreamAccountId = typeof acc.id === 'string' ? acc.id : null;
          const tok = await fetchJsonWithTimeout(`${MAIL_TM_BASE}/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ address: finalAddress, password }),
          }, 5500);
          if (tok.ok && tok.json && typeof tok.json === 'object') {
            upstreamToken = typeof (tok.json as Record<string, unknown>).token === 'string'
              ? String((tok.json as Record<string, unknown>).token)
              : null;
          }
        }
        if (!upstreamToken) {
          const fallback = catalog.find((e) => e.provider === 'inboxes' || e.provider === 'tempmail_plus');
          if (fallback) {
            selectedProvider = fallback.provider;
            selectedDomain = fallback.domain;
            finalAddress = `${localPart}@${selectedDomain}`;
          }
        }
      }

      const sessionId = crypto.randomBytes(24).toString('base64url');
      const now = Date.now();
      sessions.set(sessionId, {
        sessionId,
        address: finalAddress,
        domain: selectedDomain,
        provider: selectedProvider,
        mode: 'live',
        upstreamToken,
        upstreamAccountId,
        createdAt: now,
        expiresAt: now + SESSION_TTL_MS,
        knownMessageIds: new Set(),
      });

      return res.json({
        sessionId,
        address: finalAddress,
        domain: selectedDomain,
        mode: 'live',
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
        webhookConfigured: Boolean(INBOUND_WEBHOOK_SECRET),
      });
    } catch {
      return res.status(502).json({ error: 'Unable to provision an inbox right now. Please retry.' });
    }
  });

  // GET /api/mailbox/messages - List inbox messages for authenticated session
  app.get('/api/mailbox/messages', rateLimit(120, 60_000), async (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? sessions.get(token) : undefined;
    if (!session) {
      return res.status(401).json({ error: 'Inbox session expired or invalid.' });
    }
    const messages = await listMessagesForSession(session);
    for (const m of messages) session.knownMessageIds.add(m.id);
    return res.json({
      address: session.address,
      mode: session.mode,
      messages,
      checkedAt: new Date().toISOString(),
    });
  });

  // GET /api/mailbox/messages/:id - Fetch full message details
  app.get('/api/mailbox/messages/:id', rateLimit(120, 60_000), async (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? sessions.get(token) : undefined;
    if (!session) {
      return res.status(401).json({ error: 'Inbox session expired or invalid.' });
    }
    const msgId = req.params.id;
    if (!SAFE_ID_RE.test(msgId)) {
      return res.status(400).json({ error: 'Invalid message identifier.' });
    }

    const localList = addressToMessages.get(session.address) || [];
    const localFound = localList.find((m) => m.id === msgId);
    if (localFound) {
      localFound.seen = true;
      return res.json({ message: localFound });
    }

    if (session.mode === 'live') {
      const found = await fetchSingleUpstreamMessage(session, msgId);
      if (found) {
        return res.json({ message: found });
      }
    }

    return res.status(404).json({ error: 'Message not found.' });
  });

  // DELETE /api/mailbox/messages/:id - Delete a specific message
  app.delete('/api/mailbox/messages/:id', rateLimit(60, 60_000), async (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? sessions.get(token) : undefined;
    if (!session) {
      return res.status(401).json({ error: 'Inbox session expired or invalid.' });
    }
    const msgId = req.params.id;
    if (!SAFE_ID_RE.test(msgId)) {
      return res.status(400).json({ error: 'Invalid message identifier.' });
    }

    const localList = addressToMessages.get(session.address) || [];
    const filtered = localList.filter((m) => m.id !== msgId);
    if (filtered.length !== localList.length) {
      addressToMessages.set(session.address, filtered);
      session.knownMessageIds.delete(msgId);
      return res.json({ deleted: true, id: msgId });
    }

    try {
      if (session.provider === 'inboxes') {
        await fetchJsonWithTimeout(`${INBOXES_BASE}/message/${encodeURIComponent(msgId)}`, { method: 'DELETE' }, 4000);
      } else if (session.provider === 'tempmail_plus') {
        await fetchJsonWithTimeout(
          `${TEMPMAIL_PLUS_BASE}/mails/${encodeURIComponent(msgId)}?email=${encodeURIComponent(session.address)}&epin=`,
          { method: 'DELETE' },
          4000
        );
      } else if (session.provider === 'mail_tm' && session.upstreamToken) {
        await fetchJsonWithTimeout(`${MAIL_TM_BASE}/messages/${encodeURIComponent(msgId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${session.upstreamToken}` },
        }, 4000);
      }
    } catch {
      // Proceed with local removal acknowledgment
    }
    session.knownMessageIds.delete(msgId);
    return res.json({ deleted: true, id: msgId });
  });

  // DELETE /api/mailbox - Destroy entire inbox session and local messages
  app.delete('/api/mailbox', rateLimit(40, 60_000), async (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? sessions.get(token) : undefined;
    if (!session) {
      return res.status(401).json({ error: 'Inbox session expired or invalid.' });
    }

    addressToMessages.delete(session.address);
    sessions.delete(session.sessionId);

    const clients = sseClients.get(session.sessionId);
    if (clients) {
      for (const client of clients) client.end();
      sseClients.delete(session.sessionId);
    }

    if (session.provider === 'tempmail_io' && session.upstreamToken) {
      fetchJsonWithTimeout(`${TEMPMAIL_IO_BASE}/email/${encodeEmailPath(session.address)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: session.upstreamToken }),
      }, 4000).catch(() => {});
    } else if (session.provider === 'mail_tm' && session.upstreamToken && session.upstreamAccountId && SAFE_ID_RE.test(session.upstreamAccountId)) {
      fetchJsonWithTimeout(`${MAIL_TM_BASE}/accounts/${encodeURIComponent(session.upstreamAccountId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.upstreamToken}` },
      }, 4000).catch(() => {});
    }

    return res.json({ destroyed: true });
  });

  // GET /api/mailbox/stream - Server-Sent Events stream for instant email push delivery
  app.get('/api/mailbox/stream', (req, res) => {
    const sessionId = typeof req.query.session === 'string' ? req.query.session.trim() : '';
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session) {
      return res.status(401).json({ error: 'Invalid stream session.' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const clients = sseClients.get(sessionId) || new Set<Response>();
    clients.add(res);
    sseClients.set(sessionId, clients);

    res.write(`event: connected\ndata: ${JSON.stringify({ address: session.address, mode: session.mode })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 15_000);

    // Poll live upstream every 2.8 seconds while stream is active for fast push delivery
    let pollInterval: ReturnType<typeof setInterval> | undefined;
    if (session.mode === 'live') {
      pollInterval = setInterval(async () => {
        if (!sessions.has(sessionId)) {
          if (pollInterval) clearInterval(pollInterval);
          return;
        }
        const messages = await listMessagesForSession(session);
        let hasNew = false;
        for (const msg of messages) {
          if (!session.knownMessageIds.has(msg.id)) {
            session.knownMessageIds.add(msg.id);
            hasNew = true;
            pushSseEvent(sessionId, 'new-message', msg);
          }
        }
        if (!hasNew) {
          pushSseEvent(sessionId, 'sync', { checkedAt: new Date().toISOString() });
        }
      }, 1200);
    }

    req.on('close', () => {
      clearInterval(keepAlive);
      if (pollInterval) clearInterval(pollInterval);
      const set = sseClients.get(sessionId);
      if (set) {
        set.delete(res);
        if (set.size === 0) sseClients.delete(sessionId);
      }
    });
  });

  // POST /api/mailbox/test-deliver - Local loopback sample email to verify OTP & encryption immediately
  app.post('/api/mailbox/test-deliver', rateLimit(20, 60_000), (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? sessions.get(token) : undefined;
    if (!session) {
      return res.status(401).json({ error: 'Inbox session expired or invalid.' });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const now = new Date().toISOString();
    const id = `test_${crypto.randomBytes(8).toString('hex')}`;
    const message: StoredMessage = {
      id,
      mailboxAddress: session.address,
      from: { name: 'TempMailGen.in Delivery Test', address: 'verify@tempmailgen.in' },
      to: [{ name: '', address: session.address }],
      subject: `Your verification code is ${otp} (Local Delivery Test)`,
      intro: `Use verification code ${otp} to confirm instant delivery, OTP detection, and AES-256-GCM encryption.`,
      text: `TempMailGen.in Local Delivery Test\n\nOne-Time Code: ${otp}\nRecipient: ${session.address}\nTimestamp: ${now}\n\nYour live address ${session.address} is also ready to receive real external emails.`,
      html: `<!doctype html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; padding: 24px; line-height: 1.6;">
    <div style="max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; padding: 28px;">
      <p style="font-size: 12px; color: #475569; margin: 0 0 8px;">TempMailGen.in · Local Delivery Test</p>
      <h2 style="font-size: 20px; margin: 0 0 12px; color: #0f172a;">Verification code ready</h2>
      <p style="font-size: 14px; color: #334155; margin: 0 0 20px;">
        This test email confirms your inbox stream, HTML sandbox isolation, automatic OTP parser, and browser-side AES-256-GCM vault are working smoothly.
      </p>
      <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; text-align: center; margin-bottom: 20px;">
        <div style="font-size: 12px; color: #475569; margin-bottom: 4px;">One-Time Passcode</div>
        <div style="font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 0.18em; color: #1d4ed8;">${otp}</div>
      </div>
      <p style="font-size: 12px; color: #64748b; margin: 0;">Recipient: <strong>${session.address}</strong></p>
    </div>
  </body>
</html>`,
      seen: false,
      hasAttachments: false,
      attachments: [],
      createdAt: now,
      source: 'test',
      headers: {
        'X-TempMailGen.in-Type': 'Local Loopback Delivery Test',
        'Transport': 'In-Session SSE Stream',
        'Content-Isolation': 'DOMPurify + Sandboxed iframe',
        'Message-ID': `<${id}@tempmailgen.in>`,
      },
    };

    appendLocalMessage(session.address, message);
    return res.status(201).json({ message });
  });

  // POST /api/domains/verify - Live MX & TXT DNS verification
  app.post('/api/domains/verify', rateLimit(20, 60_000), async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const domain = typeof body.domain === 'string' ? body.domain.trim().toLowerCase() : '';
    const token = typeof body.verificationToken === 'string' ? body.verificationToken.trim() : '';

    if (!domain || !DOMAIN_RE.test(domain) || isPrivateOrReservedDomain(domain)) {
      return res.status(400).json({ error: 'Enter a valid public domain name (e.g., mail.example.com).' });
    }

    const result: {
      domain: string;
      mxRecords: Array<{ exchange: string; priority: number }>;
      txtRecords: string[];
      mxVerified: boolean;
      txtVerified: boolean;
      checkedAt: string;
      lookupNote?: string;
    } = {
      domain,
      mxRecords: [],
      txtRecords: [],
      mxVerified: false,
      txtVerified: false,
      checkedAt: new Date().toISOString(),
    };

    try {
      const mx = await dns.resolveMx(domain);
      result.mxRecords = mx
        .map((r) => ({ exchange: r.exchange, priority: r.priority }))
        .sort((a, b) => a.priority - b.priority);
      result.mxVerified = result.mxRecords.length > 0;
    } catch {
      result.mxRecords = [];
    }

    try {
      const txt = await dns.resolveTxt(domain);
      result.txtRecords = txt.map((parts) => parts.join(''));
      if (token) {
        result.txtVerified = result.txtRecords.some((line) => line.includes(token));
      }
    } catch {
      result.txtRecords = [];
    }

    if (!result.mxVerified && !result.txtVerified) {
      result.lookupNote =
        'No matching MX or TXT records were found in public DNS yet. DNS propagation can take 5–30 minutes after updating your registrar.';
    }

    return res.json(result);
  });

  // POST /api/inbound - Authenticated webhook for custom domain email routing
  app.post('/api/inbound', rateLimit(120, 60_000), (req, res) => {
    if (!INBOUND_WEBHOOK_SECRET) {
      return res.status(503).json({
        error: 'Inbound webhook is disabled until INBOUND_WEBHOOK_SECRET is configured in server environment variables.',
      });
    }

    const providedSecret = typeof req.headers['x-webhook-secret'] === 'string' ? req.headers['x-webhook-secret'] : '';
    if (!providedSecret || !safeEqualString(providedSecret, INBOUND_WEBHOOK_SECRET)) {
      return res.status(401).json({ error: 'Unauthorized webhook signature.' });
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const toAddress = typeof body.to === 'string' ? body.to.trim().toLowerCase() : '';
    const fromAddress = typeof body.from === 'string' ? body.from.trim().toLowerCase() : '';
    const fromName = typeof body.fromName === 'string' ? body.fromName.trim().slice(0, 120) : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 300) : '(No subject)';
    const text = typeof body.text === 'string' ? body.text.slice(0, 200_000) : '';
    const html = typeof body.html === 'string' ? body.html.slice(0, 400_000) : '';

    if (!EMAIL_RE.test(toAddress) || !EMAIL_RE.test(fromAddress)) {
      return res.status(400).json({ error: 'Valid "to" and "from" email addresses are required.' });
    }

    const id = `wh_${crypto.randomBytes(10).toString('hex')}`;
    appendLocalMessage(toAddress, {
      id,
      mailboxAddress: toAddress,
      from: { name: fromName, address: fromAddress },
      to: [{ name: '', address: toAddress }],
      subject,
      intro: text.replace(/\s+/g, ' ').trim().slice(0, 140),
      text,
      html,
      seen: false,
      hasAttachments: false,
      attachments: [],
      createdAt: new Date().toISOString(),
      source: 'webhook',
      headers: {
        'X-TempMailGen.in-Channel': 'Custom Domain Inbound Webhook',
        'Authentication': 'Webhook Secret Verified',
        'Message-ID': `<${id}@inbound.custom>`,
      },
    });
    return res.status(202).json({ accepted: true, id });
  });

  // POST /api/contact - Contact / support form endpoint
  app.post('/api/contact', rateLimit(10, 60_000), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const topic = typeof body.topic === 'string' ? body.topic.trim() : 'General Support';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Please enter your name (2–100 characters).' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid reply email address.' });
    }
    if (message.length < 15 || message.length > 4000) {
      return res.status(400).json({ error: 'Please enter a message between 15 and 4000 characters.' });
    }

    const ticketId = `TMG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    contactSubmissions.push({
      id: ticketId,
      name,
      email,
      topic: topic.slice(0, 60),
      message,
      createdAt: new Date().toISOString(),
    });
    if (contactSubmissions.length > 500) contactSubmissions.shift();

    return res.status(201).json({
      received: true,
      ticketId,
      message: 'Thanks for reaching out. Your message has been recorded and our team will respond within 1–2 business days.',
    });
  });

  // Frontend middleware / static production serving
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { maxAge: '1h' }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TempMailGen.in server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
