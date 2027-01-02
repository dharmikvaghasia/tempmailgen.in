import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDE_ARTICLES } from '../src/data/content.ts';
import { PLATFORM_LANDINGS } from '../src/data/platformLandings.ts';
import {
  SITE_ORIGIN,
  STATIC_PAGE_PATHS,
  escapeHtml,
  getAllCleanSitemapPaths,
  injectRouteSeoIntoHtml,
} from '../src/lib/routes.ts';
import type { ActivePage } from '../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const INDEX_PATH = path.join(DIST, 'index.html');

if (!fs.existsSync(INDEX_PATH)) {
  console.error('dist/index.html not found. Run `vite build` first.');
  process.exit(1);
}

const rawEnvOrigin = (process.env.CANONICAL_ORIGIN || process.env.APP_URL || '').trim();
const isDevOrPreviewHost = /localhost|127\.0\.0\.1|ais-dev-|ais-pre-|\.run\.app/i.test(rawEnvOrigin);
const origin = (
  rawEnvOrigin && /^https?:\/\//i.test(rawEnvOrigin) && !isDevOrPreviewHost
    ? rawEnvOrigin
    : SITE_ORIGIN
).replace(/\/+$/, '');
const gscToken = (process.env.GSC_VERIFICATION_TOKEN || '').trim();
const template = fs.readFileSync(INDEX_PATH, 'utf8');

function writeRouteHtml(routePath: string, html: string) {
  const outPath =
    routePath === '/'
      ? INDEX_PATH
      : path.join(DIST, routePath.replace(/^\/+/, ''), 'index.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
}

// 1. Pre-render all static routes
let count = 0;
for (const [page, routePath] of Object.entries(STATIC_PAGE_PATHS) as Array<[ActivePage, string]>) {
  const html = injectRouteSeoIntoHtml(template, page, null, origin, gscToken);
  writeRouteHtml(routePath, html);
  count += 1;
}

// 2. Pre-render all guide article routes (/guides/<slug>)
for (const article of GUIDE_ARTICLES) {
  const routePath = `/guides/${article.id}`;
  const html = injectRouteSeoIntoHtml(template, 'guides', article, origin, gscToken);
  writeRouteHtml(routePath, html);
  count += 1;
}

// 3. Pre-render platform landing pages with their own metadata and FAQ schema.
for (const platform of PLATFORM_LANDINGS) {
  const routePath = `/temp-mail-for/${platform.slug}`;
  const html = injectRouteSeoIntoHtml(template, 'home', null, origin, gscToken, platform);
  writeRouteHtml(routePath, html);
  count += 1;
}

// 4. Emit static clean sitemap.xml (no fake <lastmod> dates)
const sitemapEntries = getAllCleanSitemapPaths();
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries
  .map(
    (entry) =>
      `  <url>\n    <loc>${escapeHtml(`${origin}${entry.path}`)}</loc>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');

console.log(`Pre-rendered ${count} clean-URL HTML pages + sitemap.xml (${sitemapEntries.length} URLs) into dist/`);
