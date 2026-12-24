import {
  INBOXES_BASE,
  MAIL_TM_BASE,
  SAFE_ID_RE,
  TEMPMAIL_PLUS_BASE,
  decodeSessionToken,
  fetchJsonWithTimeout,
  fetchSingleUpstreamMessage,
  jsonResponse,
  readKvMessages,
  writeKvMessages,
  type CfContext,
} from '../../../_shared';

export async function onRequestGet({ request, env, params }: CfContext<{ id: string }>): Promise<Response> {
  const session = await decodeSessionToken(request, env);
  if (!session) {
    return jsonResponse({ error: 'Inbox session expired or invalid.' }, 401);
  }
  const msgId = params.id || '';
  if (!SAFE_ID_RE.test(msgId)) {
    return jsonResponse({ error: 'Invalid message identifier.' }, 400);
  }

  const localList = await readKvMessages(env, session.address);
  const localFound = localList.find((m) => m.id === msgId);
  if (localFound) {
    localFound.seen = true;
    await writeKvMessages(env, session.address, localList);
    return jsonResponse({ message: localFound });
  }

  if (session.mode === 'live') {
    const found = await fetchSingleUpstreamMessage(session, msgId, env);
    if (found) {
      return jsonResponse({ message: found });
    }
  }

  return jsonResponse({ error: 'Message not found.' }, 404);
}

export async function onRequestDelete({ request, env, params }: CfContext<{ id: string }>): Promise<Response> {
  const session = await decodeSessionToken(request, env);
  if (!session) {
    return jsonResponse({ error: 'Inbox session expired or invalid.' }, 401);
  }
  const msgId = params.id || '';
  if (!SAFE_ID_RE.test(msgId)) {
    return jsonResponse({ error: 'Invalid message identifier.' }, 400);
  }

  const localList = await readKvMessages(env, session.address);
  const filtered = localList.filter((m) => m.id !== msgId);
  if (filtered.length !== localList.length) {
    await writeKvMessages(env, session.address, filtered);
    return jsonResponse({ deleted: true, id: msgId });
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
      await fetchJsonWithTimeout(
        `${MAIL_TM_BASE}/messages/${encodeURIComponent(msgId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${session.upstreamToken}` },
        },
        4000
      );
    }
  } catch {
    // Proceed with local removal acknowledgment
  }

  return jsonResponse({ deleted: true, id: msgId });
}
