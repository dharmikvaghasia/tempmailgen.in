import {
  MAIL_TM_BASE,
  SAFE_ID_RE,
  TEMPMAIL_IO_BASE,
  decodeSessionToken,
  encodeEmailPath,
  fetchJsonWithTimeout,
  jsonResponse,
  type CfContext,
} from '../../_shared';

export async function onRequestDelete({ request, env }: CfContext): Promise<Response> {
  const session = await decodeSessionToken(request, env);
  if (!session) {
    return jsonResponse({ error: 'Inbox session expired or invalid.' }, 401);
  }

  if (env.INBOX_KV) {
    try {
      await env.INBOX_KV.delete(`inbox:${session.address}`);
    } catch {
      // Ignore KV delete failure
    }
  }

  try {
    if (session.provider === 'tempmail_io' && session.upstreamToken) {
      await fetchJsonWithTimeout(
        `${TEMPMAIL_IO_BASE}/email/${encodeEmailPath(session.address)}`,
        {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: session.upstreamToken }),
        },
        4000
      );
    } else if (
      session.provider === 'mail_tm' &&
      session.upstreamToken &&
      session.upstreamAccountId &&
      SAFE_ID_RE.test(session.upstreamAccountId)
    ) {
      await fetchJsonWithTimeout(
        `${MAIL_TM_BASE}/accounts/${encodeURIComponent(session.upstreamAccountId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${session.upstreamToken}` },
        },
        4000
      );
    }
  } catch {
    // Best-effort upstream cleanup
  }

  return jsonResponse({ destroyed: true });
}
