import {
  decodeSessionToken,
  jsonResponse,
  listMessagesForSession,
  type CfContext,
} from '../../_shared';

export async function onRequestGet({ request, env }: CfContext): Promise<Response> {
  const session = await decodeSessionToken(request, env);
  if (!session) {
    return jsonResponse({ error: 'Inbox session expired or invalid.' }, 401);
  }
  const messages = await listMessagesForSession(session, env);
  return jsonResponse({
    address: session.address,
    mode: session.mode,
    messages,
    checkedAt: new Date().toISOString(),
  });
}
