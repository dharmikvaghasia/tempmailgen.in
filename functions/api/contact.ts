import { EMAIL_RE, jsonResponse, randomHex, type CfContext } from '../_shared';

export async function onRequestPost({ request, env }: CfContext): Promise<Response> {
  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const topic = typeof body.topic === 'string' ? body.topic.trim() : 'General Support';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (name.length < 2 || name.length > 100) {
    return jsonResponse({ error: 'Please enter your name (2–100 characters).' }, 400);
  }
  if (!EMAIL_RE.test(email)) {
    return jsonResponse({ error: 'Please enter a valid reply email address.' }, 400);
  }
  if (message.length < 15 || message.length > 4000) {
    return jsonResponse({ error: 'Please enter a message between 15 and 4000 characters.' }, 400);
  }

  const ticketId = `TMG-${randomHex(3).toUpperCase()}`;

  if (!env.INBOX_KV) {
    return jsonResponse(
      { error: 'Contact form is temporarily unavailable. Please try again later.' },
      503
    );
  }

  try {
    await env.INBOX_KV.put(
      `contact:${ticketId}`,
      JSON.stringify({
        id: ticketId,
        name,
        email,
        topic: topic.slice(0, 60),
        message,
        createdAt: new Date().toISOString(),
      }),
      { expirationTtl: 60 * 60 * 24 * 30 }
    );
  } catch {
    return jsonResponse(
      { error: 'We could not save your message. Please try again later.' },
      503
    );
  }

  return jsonResponse(
    {
      received: true,
      ticketId,
      message: 'Thanks for reaching out. Your message has been recorded and our team will respond within 1–2 business days.',
    },
    201
  );
}
