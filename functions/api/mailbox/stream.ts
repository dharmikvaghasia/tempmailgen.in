// On Cloudflare Pages (edge serverless), long-lived SSE loops consume Worker CPU/subrequests.
// Sending a one-shot `event: mode` frame instructs the frontend to close EventSource cleanly
// and switch to fast stateless HTTP polling (scales effortlessly across 300+ edge locations).
export async function onRequestGet(): Promise<Response> {
  const body = `event: mode\ndata: ${JSON.stringify({ mode: 'poll', intervalMs: 2500 })}\n\n`;
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}
