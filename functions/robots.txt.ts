import { getBaseUrl, type CfContext } from './_shared';

export async function onRequestGet({ request, env }: CfContext): Promise<Response> {
  const base = getBaseUrl(request, env);
  const body = ['User-agent: *', 'Allow: /', 'Disallow: /api/', `Sitemap: ${base}/sitemap.xml`].join('\n');
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
