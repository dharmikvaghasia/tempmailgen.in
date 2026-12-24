export interface EmailParticipant {
  name: string;
  address: string;
}

export interface EmailAttachment {
  id: string;
  filename: string;
  contentType: string;
  size: number;
}

export interface EmailMessage {
  id: string;
  mailboxAddress: string;
  from: EmailParticipant;
  to: EmailParticipant[];
  subject: string;
  intro: string;
  text: string;
  html: string;
  seen: boolean;
  hasAttachments: boolean;
  attachments: EmailAttachment[];
  createdAt: string;
  source: 'live' | 'webhook' | 'test';
  headers: Record<string, string>;
}

export interface MailboxInfo {
  sessionId: string;
  address: string;
  domain: string;
  mode: 'live' | 'custom' | 'local';
  createdAt: string;
  expiresAt: string;
  webhookConfigured: boolean;
}

export interface EncryptedEnvelope {
  version: 1;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  encryptedAt: string;
}

export interface CustomDomainRecord {
  id: string;
  domain: string;
  verificationToken: string;
  addedAt: string;
  lastCheckedAt?: string;
  mxVerified: boolean;
  txtVerified: boolean;
  mxRecords: Array<{ exchange: string; priority: number }>;
  txtRecords: string[];
  lookupNote?: string;
}

export type ActivePage =
  | 'home'
  | 'domains'
  | 'security'
  | 'guides'
  | 'faq'
  | 'privacy'
  | 'terms'
  | 'cookies'
  | 'about'
  | 'contact';

export type AutoShredWindow = 'manual' | '10m' | '1h' | '24h';
