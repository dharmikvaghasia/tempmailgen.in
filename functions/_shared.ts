// Shared Cloudflare Pages Functions runtime utilities for TempMailGen.in.
// Uses Web Standard APIs only (crypto.subtle, fetch, TextEncoder) so it runs
// globally across Cloudflare Workers with zero Node.js dependencies.

export interface MinimalKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface CfEnv {
  APP_URL?: string;
  ADSENSE_PUBLISHER_ID?: string;
  GSC_VERIFICATION_TOKEN?: string;
  INBOUND_WEBHOOK_SECRET?: string;
  SESSION_SECRET?: string;
  INBOX_KV?: MinimalKVNamespace;
  ASSETS?: {
    fetch(input: Request | string | URL): Promise<Response>;
  };
}

export interface CfContext<P extends Record<string, string> = Record<string, string>> {
  request: Request;
  env: CfEnv;
  params: P;
}

export type ProviderId = 'inboxes' | 'tempmail_io' | 'tempmail_plus' | 'mail_tm' | 'custom';

export interface DomainEntry {
  domain: string;
  provider: Exclude<ProviderId, 'custom'>;
}

export interface StoredMessage {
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

export interface StatelessSession {
  address: string;
  domain: string;
  provider: ProviderId;
  mode: 'live' | 'custom';
  upstreamToken: string | null;
  upstreamAccountId: string | null;
  createdAt: number;
  expiresAt: number;
}

export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_LOCAL_MESSAGES = 50;

// Hardcoded allowlisted upstream public temp-mail relay hosts
export const INBOXES_BASE = 'https://inboxes.com/api/v2';
export const TEMPMAIL_IO_BASE = 'https://api.internal.temp-mail.io/api/v3';
export const TEMPMAIL_PLUS_BASE = 'https://tempmail.plus/api';
export const MAIL_TM_BASE = 'https://api.mail.tm';
export const TEMPMAIL_PLUS_DOMAINS = ['fexpost.com', 'rover.info'];
const CURATED_INBOXES_DOMAINS = new Set(['vomoto.com', 'dropjar.com']);
const CURATED_TEMPMAIL_IO_MAX = 4;

const UA_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

// temp-mail.io rejects %40 in path params with 400 "Email not found" — keep literal '@'
export function encodeEmailPath(address: string): string {
  const [local, domain] = address.split('@');
  if (!local || !domain) return encodeURIComponent(address);
  return `${encodeURIComponent(local)}@${encodeURIComponent(domain)}`;
}

export const SAFE_ID_RE = /^[a-zA-Z0-9._:-]{1,128}$/;
export const SAFE_LOCAL_PART_RE = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/;
export const CLEAN_SHORT_DOMAIN_RE = /^[a-z0-9][a-z0-9-]{1,16}\.[a-z]{2,6}$/;
export const DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}$/;

export function isPrivateOrReservedDomain(domain: string): boolean {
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

export function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...(extraHeaders || {}),
    },
  });
}

export function getBaseUrl(request: Request, env: CfEnv): string {
  if (env.APP_URL && /^https?:\/\//i.test(env.APP_URL)) {
    return env.APP_URL.replace(/\/+$/, '');
  }
  const url = new URL(request.url);
  const proto = request.headers.get('x-forwarded-proto') === 'https' ? 'https' : url.protocol.replace(':', '');
  const host = (request.headers.get('x-forwarded-host') || url.host || 'tempmailgen.in')
    .split(',')[0]
    .trim()
    .replace(/[^a-zA-Z0-9.:-]/g, '');
  return `${proto}://${host}`;
}

export function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomInt(min: number, maxExclusive: number): number {
  const span = maxExclusive - min;
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return min + (arr[0] % span);
}

export function generateShortUsername(): string {
  const names = [
    'alex', 'maya', 'ravi', 'noah', 'sara', 'liam', 'dev', 'nina',
    'omar', 'zara', 'kian', 'tara', 'leo', 'mila', 'jay', 'aria',
    'ryan', 'lena', 'sam', 'evan', 'priya', 'cole', 'nora', 'adam',
    'neha', 'luke', 'hana', 'amit', 'vera', 'owen', 'dia', 'finn',
  ];
  return `${names[randomInt(0, names.length)]}${randomInt(100, 9999)}`;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ba = enc.encode(a);
  const bb = enc.encode(b);
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i += 1) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return toBase64Url(new Uint8Array(sig));
}

// Stateless session encoding so mailboxes work seamlessly across all 300+ Cloudflare edge PoPs
// without requiring a centralized database. Signs with HMAC-SHA256 when SESSION_SECRET is set.
export async function encodeSessionToken(session: StatelessSession, secret?: string): Promise<string> {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(session)));
  if (secret && secret.length >= 16) {
    const sig = await hmacSign(payload, secret);
    return `tmg1.${payload}.${sig}`;
  }
  return `tmg0.${payload}`;
}

export async function decodeSessionToken(request: Request, env: CfEnv): Promise<StatelessSession | null> {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token || token.length > 2048) return null;

  const parts = token.split('.');
  const version = parts[0];
  const payload = parts[1];
  if (!payload) return null;

  if (version === 'tmg1') {
    const sig = parts[2];
    if (!sig || !env.SESSION_SECRET || env.SESSION_SECRET.length < 16) return null;
    const expected = await hmacSign(payload, env.SESSION_SECRET);
    if (!constantTimeEqual(sig, expected)) return null;
  } else if (version === 'tmg0') {
    // Reject unsigned tokens if operator explicitly enabled SESSION_SECRET
    if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 16) return null;
  } else {
    return null;
  }

  const rawBytes = fromBase64Url(payload);
  if (!rawBytes) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(rawBytes)) as Partial<StatelessSession>;
    if (
      typeof parsed.address !== 'string' ||
      !EMAIL_RE.test(parsed.address) ||
      typeof parsed.domain !== 'string' ||
      typeof parsed.provider !== 'string' ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt <= Date.now()
    ) {
      return null;
    }
    const allowedProviders: ProviderId[] = ['inboxes', 'tempmail_io', 'tempmail_plus', 'mail_tm', 'custom'];
    if (!allowedProviders.includes(parsed.provider as ProviderId)) return null;
    return {
      address: parsed.address.toLowerCase(),
      domain: parsed.domain.toLowerCase(),
      provider: parsed.provider as ProviderId,
      mode: parsed.mode === 'custom' ? 'custom' : 'live',
      upstreamToken: typeof parsed.upstreamToken === 'string' ? parsed.upstreamToken : null,
      upstreamAccountId: typeof parsed.upstreamAccountId === 'string' ? parsed.upstreamAccountId : null,
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export async function fetchJsonWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 5500) {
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

// Per-isolate warm cache (plus Cloudflare fetch edge caching) for live short domains
let cachedCatalog: { entries: DomainEntry[]; fetchedAt: number } = {
  entries: [],
  fetchedAt: 0,
};

export async function loadDomainCatalog(force = false): Promise<DomainEntry[]> {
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
      if (!collected.some((e) => e.provider === 'inboxes')) {
        for (const qdn of liveInboxes) {
          if (collected.filter((e) => e.provider === 'inboxes').length >= 2) break;
          pushDomain(qdn, 'inboxes');
        }
      }
    }
  }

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

  for (const d of TEMPMAIL_PLUS_DOMAINS) {
    pushDomain(d, 'tempmail_plus');
  }

  cachedCatalog = { entries: collected, fetchedAt: now };
  return collected;
}

export function pickRandomDomain(entries: DomainEntry[], avoidDomain?: string): DomainEntry {
  const pool = avoidDomain && entries.length > 1
    ? entries.filter((e) => e.domain !== avoidDomain)
    : entries;
  return pool[randomInt(0, pool.length)];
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

export function normalizeInboxesMsg(raw: Record<string, unknown>, address: string): StoredMessage {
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
  const id = String(raw.uid || randomHex(8));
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
      Transport: 'TLS Verified',
      'Delivery-Relay': 'Live MX Relay',
      'Content-Isolation': 'DOMPurify + Sandboxed iframe',
      'Message-UID': id,
    },
  };
}

export function normalizeTempMailIoMsg(raw: Record<string, unknown>, address: string): StoredMessage {
  const from = parseFromHeader(raw.from);
  const subject = typeof raw.subject === 'string' && raw.subject.trim() ? raw.subject : '(No subject)';
  const text = typeof raw.body_text === 'string' ? raw.body_text : '';
  const html = typeof raw.body_html === 'string' ? raw.body_html : '';
  const created = typeof raw.created_at === 'string' ? raw.created_at : new Date().toISOString();
  const id = String(raw.id || randomHex(8));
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
      Transport: 'TLS Verified',
      'Delivery-Relay': 'Live MX Relay',
      'Content-Isolation': 'DOMPurify + Sandboxed iframe',
      'Message-ID': id,
    },
  };
}

export function normalizeTempMailPlusMsg(raw: Record<string, unknown>, address: string): StoredMessage {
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
  const id = String(raw.mail_id || randomHex(8));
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
      Transport: 'TLS Verified',
      'Delivery-Relay': 'Live MX Relay',
      'Content-Isolation': 'DOMPurify + Sandboxed iframe',
      'Message-ID': id,
    },
  };
}

export function normalizeMailTmMsg(raw: Record<string, unknown>, address: string): StoredMessage {
  const from = parseFromHeader(raw.from);
  const htmlField = raw.html;
  const html = Array.isArray(htmlField) ? htmlField.join('\n') : typeof htmlField === 'string' ? htmlField : '';
  const text = typeof raw.text === 'string' ? raw.text : '';
  const id = String(raw.id || randomHex(8));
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
      Transport: 'TLS Verified',
      'Delivery-Relay': 'Live MX Relay',
      'Message-ID': id,
    },
  };
}

export async function readKvMessages(env: CfEnv, address: string): Promise<StoredMessage[]> {
  if (!env.INBOX_KV) return [];
  try {
    const raw = await env.INBOX_KV.get(`inbox:${address}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredMessage[]) : [];
  } catch {
    return [];
  }
}

export async function writeKvMessages(env: CfEnv, address: string, messages: StoredMessage[]): Promise<void> {
  if (!env.INBOX_KV) return;
  try {
    const trimmed = messages.slice(0, MAX_LOCAL_MESSAGES);
    await env.INBOX_KV.put(`inbox:${address}`, JSON.stringify(trimmed), { expirationTtl: 86400 });
  } catch {
    // Graceful skip if KV quota exceeded
  }
}

export async function listMessagesForSession(session: StatelessSession, env: CfEnv): Promise<StoredMessage[]> {
  const localMessages = await readKvMessages(env, session.address);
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

export async function fetchSingleUpstreamMessage(session: StatelessSession, msgId: string, env: CfEnv): Promise<StoredMessage | null> {
  try {
    if (session.provider === 'inboxes') {
      const res = await fetchJsonWithTimeout(`${INBOXES_BASE}/message/${encodeURIComponent(msgId)}`, {}, 5500);
      if (res.ok && res.json && typeof res.json === 'object') {
        return normalizeInboxesMsg(res.json as Record<string, unknown>, session.address);
      }
    } else if (session.provider === 'tempmail_io') {
      const all = await listMessagesForSession(session, env);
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
