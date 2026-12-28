import { getAllCleanSitemapPaths } from '../src/lib/routes';
import { escapeXml, getBaseUrl, type CfContext } from './_shared';

export async function onRequestGet({ request, env }: CfContext): Promise<Response> {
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
