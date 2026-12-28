import { getAllCleanSitemapPaths } from '../src/lib/routes';
import { escapeXml, getBaseUrl, type CfContext } from './_shared';

export async function handleAdsTxt({ env, request }: CfContext): Promise<Response> {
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

export async function handleRobotsTxt({ request, env }: CfContext): Promise<Response> {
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

export async function handleSitemapXml({ request, env }: CfContext): Promise<Response> {
  const base = getBaseUrl(request, env);
  const entries = getAllCleanSitemapPaths();

  // Intentionally omits <lastmod> rather than fabricating today's date on every request.
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (u) =>
      `  <url>\n    <loc>${escapeXml(`${base}${u.path}`)}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
