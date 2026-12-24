import type { EncryptedEnvelope } from '../types';

const PBKDF2_ITERATIONS = 250_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPayload(payload: unknown, passphrase: string): Promise<EncryptedEnvelope> {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveAesKey(passphrase, salt);
  const plaintext = encoder.encode(JSON.stringify(payload));

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    plaintext
  );

  return {
    version: 1,
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA-256',
    iterations: PBKDF2_ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
    encryptedAt: new Date().toISOString(),
  };
}

export async function decryptPayload<T = unknown>(envelope: EncryptedEnvelope, passphrase: string): Promise<T> {
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const key = await deriveAesKey(passphrase, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    ciphertext as unknown as BufferSource
  );

  const decoder = new TextDecoder();
  return JSON.parse(decoder.decode(decrypted)) as T;
}

export async function computeFingerprint(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  const bytes = new Uint8Array(hash);
  return Array.from(bytes.slice(0, 10))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(':');
}

export function generateStrongPassphrase(): string {
  const words = [
    'timber', 'quartz', 'harbor', 'linen', 'cobalt', 'vector', 'granite', 'canvas',
    'prism', 'cedar', 'beacon', 'ridge', 'canyon', 'silver', 'anchor', 'socket',
    'meadow', 'bridge', 'lantern', 'marble', 'cinder', 'voyage', 'summit', 'mirror',
  ];
  const picks: string[] = [];
  for (let i = 0; i < 4; i++) {
    const idxBuf = new Uint32Array(1);
    crypto.getRandomValues(idxBuf);
    picks.push(words[idxBuf[0] % words.length]);
  }
  const numBuf = new Uint16Array(1);
  crypto.getRandomValues(numBuf);
  return `${picks.join('-')}-${100 + (numBuf[0] % 900)}`;
}

export function generateVerificationToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `tempmailgen-verify=${hex}`;
}

export function extractOtpCodes(text: string): string[] {
  if (!text) return [];
  const results = new Set<string>();
  // High-confidence patterns near verification keywords
  const keywordRe = /(?:code|otp|pin|passcode|token|verification|verify|confirm)[^\d\n]{0,24}\b(\d{4,8})\b/gi;
  let match: RegExpExecArray | null;
  while ((match = keywordRe.exec(text)) !== null) {
    if (match[1]) results.add(match[1]);
  }
  // Standalone 6-digit codes not resembling years
  if (results.size === 0) {
    const standalone = text.match(/\b\d{6}\b/g) || [];
    for (const code of standalone) {
      if (!/^20[2-3]\d/.test(code)) {
        results.add(code);
      }
    }
  }
  return Array.from(results).slice(0, 3);
}
