import { GUIDE_ARTICLES } from '../src/data/content';
import { escapeXml, getBaseUrl, type CfContext } from './_shared';

export async function onRequestGet({ request, env }: CfContext): Promise<Response> {
  const base = getBaseUrl(request, env);
  const today = new Date().toISOString().split('T')[0];

  const staticPages = [
    { loc: `${base}/`, priority: '1.0', changefreq: 'daily' },
    { loc: `${base}/?page=domains`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${base}/?page=security`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${base}/?page=guides`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${base}/?page=faq`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${base}/?page=about`, priority: '0.6', changefreq: 'monthly' },
    { loc: `${base}/?page=contact`, priority: '0.6', changefreq: 'monthly' },
    { loc: `${base}/?page=privacy`, priority: '0.5', changefreq: 'yearly' },
    { loc: `${base}/?page=terms`, priority: '0.5', changefreq: 'yearly' },
    { loc: `${base}/?page=cookies`, priority: '0.5', changefreq: 'yearly' },
  ];

  const articleUrls = GUIDE_ARTICLES.map((a) => ({
    loc: `${base}/?page=guides&article=${encodeURIComponent(String(a.id))}`,
    priority: '0.8',
    changefreq: 'monthly',
  }));

  const urls = [...staticPages, ...articleUrls];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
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
