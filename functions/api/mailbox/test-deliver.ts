import {
  decodeSessionToken,
  jsonResponse,
  randomHex,
  randomInt,
  readKvMessages,
  writeKvMessages,
  type CfContext,
  type StoredMessage,
} from '../../_shared';

export async function onRequestPost({ request, env }: CfContext): Promise<Response> {
  const session = await decodeSessionToken(request, env);
  if (!session) {
    return jsonResponse({ error: 'Inbox session expired or invalid.' }, 401);
  }

  const otp = String(randomInt(100000, 999999));
  const now = new Date().toISOString();
  const id = `test_${randomHex(8)}`;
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
      Transport: 'Edge API Delivery',
      'Content-Isolation': 'DOMPurify + Sandboxed iframe',
      'Message-ID': `<${id}@tempmailgen.in>`,
    },
  };

  if (env.INBOX_KV) {
    const existing = await readKvMessages(env, session.address);
    await writeKvMessages(env, session.address, [message, ...existing]);
  }

  return jsonResponse({ message }, 201);
}
