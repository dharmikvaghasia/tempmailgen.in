import {
  EMAIL_RE,
  constantTimeEqual,
  jsonResponse,
  randomHex,
  readKvMessages,
  writeKvMessages,
  type CfContext,
  type StoredMessage,
} from '../_shared';

export async function onRequestPost({ request, env }: CfContext): Promise<Response> {
  const secret = env.INBOUND_WEBHOOK_SECRET || '';
  if (!secret) {
    return jsonResponse(
      { error: 'Inbound webhook is disabled until INBOUND_WEBHOOK_SECRET is configured in Cloudflare environment variables.' },
      503
    );
  }

  const provided = request.headers.get('x-webhook-secret') || '';
  if (!provided || !constantTimeEqual(provided, secret)) {
    return jsonResponse({ error: 'Unauthorized webhook signature.' }, 401);
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const toAddress = typeof body.to === 'string' ? body.to.trim().toLowerCase() : '';
  const fromAddress = typeof body.from === 'string' ? body.from.trim().toLowerCase() : '';
  const fromName = typeof body.fromName === 'string' ? body.fromName.trim().slice(0, 120) : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 300) : '(No subject)';
  const text = typeof body.text === 'string' ? body.text.slice(0, 200_000) : '';
  const html = typeof body.html === 'string' ? body.html.slice(0, 400_000) : '';

  if (!EMAIL_RE.test(toAddress) || !EMAIL_RE.test(fromAddress)) {
    return jsonResponse({ error: 'Valid "to" and "from" email addresses are required.' }, 400);
  }

  if (!env.INBOX_KV) {
    return jsonResponse(
      { error: 'Bind a Cloudflare KV namespace named INBOX_KV to store custom-domain inbound webhook emails.' },
      503
    );
  }

  const id = `wh_${randomHex(10)}`;
  const msg: StoredMessage = {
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
      Authentication: 'Webhook Secret Verified',
      'Message-ID': `<${id}@inbound.custom>`,
    },
  };

  const existing = await readKvMessages(env, toAddress);
  await writeKvMessages(env, toAddress, [msg, ...existing]);

  return jsonResponse({ accepted: true, id }, 202);
}
