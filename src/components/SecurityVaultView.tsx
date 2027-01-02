import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Copy, Download, Lock, ShieldCheck, Unlock, Upload } from 'lucide-react';
import type { EmailMessage, EncryptedEnvelope } from '../types';
import { decryptPayload, encryptPayload, generateStrongPassphrase } from '../lib/crypto';

interface SecurityVaultViewProps {
  messages: EmailMessage[];
  vaultEnabled: boolean;
  vaultLocked: boolean;
  keyFingerprint: string | null;
  vaultPassphrase: string | null;
  onEnableVault: (passphrase: string) => Promise<void>;
  onLockVault: () => void;
  onUnlockVault: (passphrase: string) => Promise<boolean>;
  onDisableVault: () => void;
  onImportDecryptedMessages: (imported: EmailMessage[]) => void;
}

export function SecurityVaultView({
  messages,
  vaultEnabled,
  vaultLocked,
  keyFingerprint,
  vaultPassphrase,
  onEnableVault,
  onLockVault,
  onUnlockVault,
  onDisableVault,
  onImportDecryptedMessages,
}: SecurityVaultViewProps) {
  const [passInput, setPassInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [unlockInput, setUnlockInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedPass, setCopiedPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [pendingImportEnvelope, setPendingImportEnvelope] = useState<EncryptedEnvelope | null>(null);
  const [importPassphrase, setImportPassphrase] = useState('');

  const handleGeneratePassphrase = () => {
    const generated = generateStrongPassphrase();
    setPassInput(generated);
    setConfirmInput(generated);
    setErrorMessage(null);
    setStatusMessage('Strong random passphrase generated. Copy and store it safely before enabling Vault Lock.');
  };

  const handleCopyPass = async () => {
    if (!passInput) return;
    try {
      await navigator.clipboard.writeText(passInput);
      setCopiedPass(true);
      setTimeout(() => setCopiedPass(false), 1600);
    } catch {
      // Ignore
    }
  };

  const handleEnable = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (passInput.length < 8) {
      setErrorMessage('Use at least 8 characters for your vault passphrase.');
      return;
    }
    if (passInput !== confirmInput) {
      setErrorMessage('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      await onEnableVault(passInput);
      setPassInput('');
      setConfirmInput('');
      setStatusMessage('Vault Lock enabled. Current messages are now encrypted locally with AES-256-GCM.');
    } catch {
      setErrorMessage('Unable to initialize Web Crypto vault in this browser.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const ok = await onUnlockVault(unlockInput);
    if (!ok) {
      setErrorMessage('Passphrase did not unlock the stored vault envelope.');
    } else {
      setUnlockInput('');
      setStatusMessage('Vault unlocked locally in memory.');
    }
  };

  const handleExportEncrypted = async () => {
    setErrorMessage(null);
    const activePass = vaultPassphrase;
    if (!activePass) {
      setErrorMessage('Enable and unlock Vault Lock first to export an encrypted backup.');
      return;
    }
    try {
      const envelope = await encryptPayload(
        { exportedAt: new Date().toISOString(), count: messages.length, messages },
        activePass
      );
      const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tempmailgen-vault-${new Date().toISOString().slice(0, 10)}.cipherbox`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage(`Exported ${messages.length} message(s) into an encrypted .cipherbox archive.`);
    } catch {
      setErrorMessage('Export failed. Please try again.');
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setStatusMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EncryptedEnvelope;
      if (parsed.algorithm !== 'AES-256-GCM' || !parsed.ciphertext || !parsed.iv || !parsed.salt) {
        setErrorMessage('Selected file is not a valid TempMailGen.in encrypted backup.');
        return;
      }
      setPendingImportEnvelope(parsed);
      setStatusMessage('Backup loaded. Enter its original passphrase below to decrypt and restore messages.');
    } catch {
      setErrorMessage('Could not parse the selected backup file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleDecryptImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingImportEnvelope) return;
    setErrorMessage(null);
    try {
      const payload = await decryptPayload<{ messages?: EmailMessage[] }>(
        pendingImportEnvelope,
        importPassphrase
      );
      if (Array.isArray(payload.messages)) {
        onImportDecryptedMessages(payload.messages);
        setPendingImportEnvelope(null);
        setImportPassphrase('');
        setStatusMessage(`Decrypted and restored ${payload.messages.length} message(s) into your inbox.`);
      } else {
        setErrorMessage('Decrypted archive did not contain any messages.');
      }
    } catch {
      setErrorMessage('Incorrect passphrase for this encrypted backup.');
    }
  };

  return (
    <section aria-label="Security and Inbox Encryption Vault" className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10">
      {/* Hero Banner */}
      <div className="max-w-3xl">
        <h1 className="font-display balance-text text-[clamp(1.9rem,3.5vw,2.75rem)] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
          Browser-side encryption for saved messages
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
          Vault Lock encrypts saved email copies before storing them locally or downloading backups. Keys are derived on-device with PBKDF2-SHA-256 (250,000 iterations) and never transmitted. Incoming mail is still handled by the delivery provider, so this is not end-to-end encryption.
        </p>
      </div>

      {/* 16:9 Architectural Feature Visual */}
      <div className="mt-8 aspect-[16/9] max-h-[420px] w-full rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800">
        <img
          src="/src/assets/images/security_encryption_vault_1798103192733.jpg"
          alt="Frosted optical glass prisms representing layered cryptographic encryption"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Interactive Vault Control + Architecture Split */}
      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Vault Lock Controls
            </h2>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {vaultEnabled ? (vaultLocked ? 'Locked' : 'Active · Unlocked') : 'Not enabled'}
            </span>
          </div>

          {statusMessage && (
            <p className="mt-4 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900/60 rounded-lg px-3.5 py-2.5">
              {statusMessage}
            </p>
          )}
          {errorMessage && (
            <p className="mt-4 text-xs leading-relaxed text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg px-3.5 py-2.5">
              {errorMessage}
            </p>
          )}

          {!vaultEnabled ? (
            <form onSubmit={handleEnable} className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="vault-pass" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Vault passphrase
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassphrase}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Generate strong passphrase
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    id="vault-pass"
                    type="text"
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    placeholder="At least 8 characters"
                    className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  />
                  {passInput && (
                    <button
                      type="button"
                      onClick={handleCopyPass}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      {copiedPass ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPass ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="vault-confirm" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Confirm passphrase
                </label>
                <input
                  id="vault-confirm"
                  type="password"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder="Re-enter passphrase"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                <span>{busy ? 'Encrypting…' : 'Enable Vault Lock'}</span>
              </button>
            </form>
          ) : (
            <div className="mt-5 space-y-5">
              {keyFingerprint && (
                <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg">
                  <p className="text-xs text-slate-500 dark:text-slate-400">SHA-256 key fingerprint</p>
                  <p className="mt-1 font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums break-all">
                    {keyFingerprint}
                  </p>
                </div>
              )}

              {vaultLocked ? (
                <form onSubmit={handleUnlock} className="space-y-3">
                  <input
                    type="password"
                    value={unlockInput}
                    onChange={(e) => setUnlockInput(e.target.value)}
                    placeholder="Enter vault passphrase to unlock"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                    >
                      <Unlock className="w-4 h-4" />
                      <span>Unlock Vault</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDisableVault}
                      className="px-4 py-2.5 text-sm font-medium text-red-700 dark:text-red-400 border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                    >
                      Reset Vault
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onLockVault}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Lock Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportEncrypted}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export .cipherbox</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDisableVault}
                    className="px-4 py-2.5 text-sm font-medium text-red-700 dark:text-red-400 border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                  >
                    Disable Vault
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Import Encrypted Backup */}
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Restore encrypted archive
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Decrypt a previously exported <span className="font-mono">.cipherbox</span> file offline in your browser.
                </p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".cipherbox,.json"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Archive</span>
              </button>
            </div>

            {pendingImportEnvelope && (
              <form onSubmit={handleDecryptImport} className="mt-3 flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={importPassphrase}
                  onChange={(e) => setImportPassphrase(e.target.value)}
                  placeholder="Enter archive passphrase"
                  className="flex-1 px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Decrypt &amp; Restore
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Cryptographic Specification Table */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <span>Cryptographic specification</span>
            </h2>
            <dl className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {[
                ['Cipher', 'AES-256-GCM (authenticated)'],
                ['Key derivation', 'PBKDF2 with SHA-256'],
                ['Iterations', '250,000 rounds'],
                ['Salt / IV length', '16 bytes / 12 bytes random'],
                ['HTML sanitization', 'DOMPurify + strict CSP iframe'],
                ['Remote trackers', 'Blocked by default'],
                ['Server knowledge', 'Zero passphrase storage'],
              ].map(([label, val]) => (
                <div key={label} className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
                  <dd className="font-mono text-xs text-slate-900 dark:text-slate-100 text-right tabular-nums">
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
