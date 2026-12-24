import type { CfContext } from './_shared';

export async function onRequestGet({ env, request }: CfContext): Promise<Response> {
  const pubId = (env.ADSENSE_PUBLISHER_ID || '').trim();
  if (/^pub-\d{10,24}$/.test(pubId)) {
    return new Response(`google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  if (env.ASSETS) {
    const assetRes = await env.ASSETS.fetch(new URL('/ads.txt', request.url));
    if (assetRes.ok) {
      return new Response(await assetRes.text(), {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }
  }

  return new Response(
    '# Add ADSENSE_PUBLISHER_ID=pub-XXXXXXXXXXXXXXXX in Cloudflare Pages Environment Variables\n',
    {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    }
  );
}
