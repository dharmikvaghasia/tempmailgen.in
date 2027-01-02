import { FAQ_ENTRIES, GUIDE_ARTICLES, LEGAL_DOCUMENTS, type GuideArticle } from '../data/content.ts';
import type { ActivePage } from '../types.ts';

export const SITE_ORIGIN = 'https://tempmailgen.in';
export const SITE_NAME = 'TempMailGen.in';

export const STATIC_PAGE_PATHS: Record<ActivePage, string> = {
  home: '/',
  domains: '/domains',
  security: '/security',
  guides: '/guides',
  faq: '/faq',
  about: '/about',
  contact: '/contact',
  privacy: '/privacy',
  terms: '/terms',
  cookies: '/cookies',
};

const VALID_PAGES = new Set<ActivePage>(Object.keys(STATIC_PAGE_PATHS) as ActivePage[]);

export function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function getPagePath(page: ActivePage, article?: GuideArticle | string | null): string {
  if (page === 'guides' && article) {
    const slug = typeof article === 'string' ? article : article.id;
    if (slug) return `/guides/${encodeURIComponent(slug)}`;
  }
  return STATIC_PAGE_PATHS[page] || '/';
}

export function getCanonicalUrl(page: ActivePage, article?: GuideArticle | string | null, origin = SITE_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}${getPagePath(page, article)}`;
}

export interface ParsedRoute {
  page: ActivePage;
  article: GuideArticle | null;
  legacyRedirectPath: string | null;
  notFound: boolean;
}

export function parseRoute(pathname: string, search = ''): ParsedRoute {
  // Handle legacy query-parameter URLs (?page=...&article=...) for 301 redirects
  if (search) {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const legacyPage = params.get('page') as ActivePage | null;
    if (legacyPage && VALID_PAGES.has(legacyPage)) {
      const legacyArticleSlug = params.get('article');
      const foundArticle =
        legacyPage === 'guides' && legacyArticleSlug
          ? GUIDE_ARTICLES.find((a) => a.id === legacyArticleSlug) || null
          : null;
      return {
        page: legacyPage,
        article: foundArticle,
        legacyRedirectPath: getPagePath(legacyPage, foundArticle),
        notFound: false,
      };
    }
  }

  // Normalize trailing slash (keep '/' as '/')
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname || '/';

  if (normalized === '/' || normalized === '/index.html') {
    return { page: 'home', article: null, legacyRedirectPath: null, notFound: false };
  }

  if (normalized.startsWith('/guides/')) {
    let rawSlug = normalized.slice('/guides/'.length);
    try {
      rawSlug = decodeURIComponent(rawSlug);
    } catch {
      return { page: 'guides', article: null, legacyRedirectPath: null, notFound: true };
    }
    const found = GUIDE_ARTICLES.find((a) => a.id === rawSlug) || null;
    if (found) {
      return { page: 'guides', article: found, legacyRedirectPath: null, notFound: false };
    }
    return { page: 'guides', article: null, legacyRedirectPath: null, notFound: true };
  }

  for (const [page, path] of Object.entries(STATIC_PAGE_PATHS) as Array<[ActivePage, string]>) {
    if (path !== '/' && normalized === path) {
      return { page, article: null, legacyRedirectPath: null, notFound: false };
    }
  }

  return { page: 'home', article: null, legacyRedirectPath: null, notFound: true };
}

export interface RouteMeta {
  title: string;
  description: string;
  canonical: string;
  path: string;
  ogType: 'website' | 'article';
  keywords: string;
}

const DEFAULT_KEYWORDS =
  'tempmailgen, tempmailgen.in, temp mail, free temporary email, disposable email generator, custom name temp mail, instant OTP email, 1 hour temp mail, 24 hour temp mail, 10 minute mail, encrypted temporary email, AES-256 inbox, custom domain temp mail';

export function getRouteMeta(page: ActivePage, article?: GuideArticle | null, origin = SITE_ORIGIN): RouteMeta {
  const path = getPagePath(page, article);
  const canonical = `${origin.replace(/\/+$/, '')}${path}`;

  if (page === 'guides' && article) {
    const cleanSummary = article.summary.trim();
    const description =
      cleanSummary.length <= 160 ? cleanSummary : `${cleanSummary.slice(0, 157).trimEnd()}...`;
    return {
      title: `${article.title} | ${SITE_NAME}`,
      description,
      canonical,
      path,
      ogType: 'article',
      keywords: `${article.category.toLowerCase()}, ${DEFAULT_KEYWORDS}`,
    };
  }

  const pageMeta: Record<ActivePage, { title: string; description: string; keywords?: string }> = {
    home: {
      title: 'TempMailGen.in – Free Temp Mail, Custom Name & Instant OTP',
      description:
        'Free temporary email with custom names, auto-refresh OTP, flexible expiry, and optional browser-side AES-256-GCM encryption for saved messages.',
    },
    domains: {
      title: 'Custom Domains & Live DNS Verification | TempMailGen.in',
      description:
        'Connect your own custom domain for disposable email testing. Generate TXT tokens, verify live MX and DNS records, and route mail with Cloudflare Email Workers.',
      keywords: 'custom domain temp mail, MX verification, Cloudflare email worker, disposable email domain, DNS routing',
    },
    security: {
      title: 'Browser-Side Encryption for Saved Email | TempMailGen.in',
      description:
        'Encrypt saved message copies in your browser with AES-256-GCM and PBKDF2-SHA-256. Incoming mail is handled by the delivery provider and is not end-to-end encrypted.',
      keywords: 'AES-256-GCM email encryption, client-side vault lock, PBKDF2 web crypto, encrypted temporary inbox',
    },
    guides: {
      title: 'Email Privacy, Encryption & DNS Guides | TempMailGen.in',
      description: 'Practical guides to choosing temporary email safely, inbox privacy, browser encryption, custom domain DNS, and authorized email testing.',
      keywords: 'email privacy guides, temp mail tutorials, DNS authentication guide, phishing prevention, QA email testing',
    },
    faq: {
      title: 'Frequently Asked Questions (FAQ) | TempMailGen.in',
      description:
        'Clear answers about temporary email delivery, instant OTP codes, custom domain routing, client-side AES-256-GCM Vault Lock, and safe HTML email viewing.',
      keywords: 'temp mail faq, disposable email questions, OTP email help, custom domain faq',
    },
    about: {
      title: 'About TempMailGen.in – Privacy-First Disposable Email',
      description:
        'Learn how TempMailGen.in delivers fast, clean temporary email with client-side Web Crypto encryption, sandboxed HTML viewing, and live MX-verified mail relays.',
    },
    contact: {
      title: 'Contact & Support | TempMailGen.in',
      description:
        'Reach the TempMailGen.in team for custom domain DNS setup questions, privacy requests, abuse reporting, or partnership inquiries.',
    },
    privacy: {
      title: 'Privacy Policy | TempMailGen.in',
      description:
        'Read the TempMailGen.in Privacy Policy covering ephemeral mailbox handling, local browser storage, encrypted vaults, HTTPS transport, and advertising disclosures.',
    },
    terms: {
      title: 'Terms of Service | TempMailGen.in',
      description:
        'Review the Terms of Service and acceptable use policy for TempMailGen.in disposable email addresses and custom domain routing tools.',
    },
    cookies: {
      title: 'Cookie Policy | TempMailGen.in',
      description:
        'Understand how TempMailGen.in uses essential local storage preferences and optional third-party advertising cookies, and how to manage them.',
    },
  };

  const entry = pageMeta[page];
  return {
    title: entry.title,
    description: entry.description,
    canonical,
    path,
    ogType: 'website',
    keywords: entry.keywords || DEFAULT_KEYWORDS,
  };
}

export function buildStructuredDataJson(page: ActivePage, article?: GuideArticle | null, origin = SITE_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const blocks: unknown[] = [];

  if (page === 'guides' && article) {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: article.title,
      description: article.summary,
      articleSection: article.category,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': getCanonicalUrl('guides', article, cleanOrigin),
      },
      publisher: {
        '@type': 'Organization',
        name: SITE_NAME,
        url: cleanOrigin,
      },
      author: {
        '@type': 'Organization',
        name: SITE_NAME,
      },
    });
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${cleanOrigin}/` },
        { '@type': 'ListItem', position: 2, name: 'Guides', item: `${cleanOrigin}/guides` },
        {
          '@type': 'ListItem',
          position: 3,
          name: article.title,
          item: getCanonicalUrl('guides', article, cleanOrigin),
        },
      ],
    });
  } else if (page === 'home') {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: `${cleanOrigin}/`,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      description: getRouteMeta('home', null, cleanOrigin).description,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      featureList: [
        '1-Click Copy and auto-refresh OTP delivery',
        'Free custom email username generator (myname@domain)',
        'Flexible 10 min, 1 hour, 24 hour, and manual expiry controls',
        'Curated live MX-verified short disposable email domains',
        'Client-side AES-256-GCM inbox encryption',
        'Sandboxed safe HTML email viewing',
        'Custom domain MX and TXT DNS verification',
      ],
    });
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: cleanOrigin,
      description: getRouteMeta('home', null, cleanOrigin).description,
    });
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ENTRIES.slice(0, 6).map((q) => ({
        '@type': 'Question',
        name: q.question,
        acceptedAnswer: { '@type': 'Answer', text: q.answer },
      })),
    });
  } else if (page === 'faq') {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ENTRIES.map((q) => ({
        '@type': 'Question',
        name: q.question,
        acceptedAnswer: { '@type': 'Answer', text: q.answer },
      })),
    });
  } else {
    const meta = getRouteMeta(page, null, cleanOrigin);
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: meta.title,
      description: meta.description,
      url: meta.canonical,
      isPartOf: {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: cleanOrigin,
      },
    });
  }

  return blocks
    .map((block) => `<script type="application/ld+json">${JSON.stringify(block).replaceAll('</script', '<\\/script')}</script>`)
    .join('\n    ');
}

function renderNavHeader(): string {
  return `<header class="sticky top-0 z-40 bg-white/95 dark:bg-[#0B0F17]/95 border-b border-slate-200 dark:border-slate-800/80">
  <div class="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
    <a href="/" class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">TempMailGen</a>
    <nav aria-label="Primary" class="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
      <a href="/">Inbox</a>
      <a href="/domains">Domains</a>
      <a href="/security">Security</a>
      <a href="/guides">Guides</a>
      <a href="/faq">FAQ</a>
    </nav>
    <a href="/" class="hidden sm:inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg">New Address</a>
  </div>
</header>`;
}

function renderFooter(): string {
  return `<footer class="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] mt-20">
  <div class="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-10 text-sm text-slate-600 dark:text-slate-400">
    <div class="md:col-span-5">
      <a href="/" class="font-display text-lg font-bold text-slate-900 dark:text-white">TempMailGen.in</a>
      <p class="mt-3">Private disposable email with instant OTP delivery, optional client-side AES-256-GCM encryption, and custom domain DNS management.</p>
      <p class="mt-3">Support: <a href="mailto:support@tempmailgen.in">support@tempmailgen.in</a></p>
    </div>
    <div class="md:col-span-2">
      <h3 class="font-semibold text-slate-900 dark:text-white">Product</h3>
      <ul class="mt-3 space-y-2">
        <li><a href="/">Temporary Inbox</a></li>
        <li><a href="/domains">Custom Domains</a></li>
        <li><a href="/security">Encryption Vault</a></li>
      </ul>
    </div>
    <div class="md:col-span-2">
      <h3 class="font-semibold text-slate-900 dark:text-white">Resources</h3>
      <ul class="mt-3 space-y-2">
        <li><a href="/guides">Privacy Guides</a></li>
        <li><a href="/faq">FAQ</a></li>
        <li><a href="/about">About Us</a></li>
        <li><a href="/contact">Contact</a></li>
      </ul>
    </div>
    <div class="md:col-span-3">
      <h3 class="font-semibold text-slate-900 dark:text-white">Legal &amp; Policies</h3>
      <ul class="mt-3 space-y-2">
        <li><a href="/privacy">Privacy Policy</a></li>
        <li><a href="/terms">Terms of Service</a></li>
        <li><a href="/cookies">Cookie Policy</a></li>
      </ul>
    </div>
  </div>
</footer>`;
}

// Generates full semantic HTML inside <div id="root"> so crawlers read real headings,
// text content, and crawlable <a href> links directly in the initial HTTP 200 response.
export function renderPreRenderedBody(page: ActivePage, article?: GuideArticle | null): string {
  let mainHtml = '';

  if (page === 'home') {
    const featured = GUIDE_ARTICLES.slice(0, 4)
      .map(
        (a) =>
          `<article><h3><a href="${escapeHtml(getPagePath('guides', a))}">${escapeHtml(a.title)}</a></h3><p>${escapeHtml(a.summary)}</p></article>`
      )
      .join('\n');
    const faqs = FAQ_ENTRIES.slice(0, 6)
      .map((f) => `<section><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></section>`)
      .join('\n');
    mainHtml = `<section class="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10 space-y-12">
  <div>
    <h1 class="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Temporary email with optional browser-side vault encryption</h1>
    <p class="mt-4 text-lg text-slate-600 dark:text-slate-400 max-w-2xl">Receive verification codes and signup mail without exposing your personal address. Use optional Vault Lock to encrypt saved message copies in your browser; incoming mail is still handled by the delivery provider.</p>
  </div>
  <section>
    <h2>Built to replace cluttered disposable mail websites</h2>
    <p>Keep your personal inbox quiet with instant email delivery, client-side cryptography, and clean HTML isolation—without pop-ups or forced sign-ups.</p>
    <ul>
      <li><strong>AES-256-GCM Vault Lock:</strong> Encrypt saved messages locally using PBKDF2-SHA-256 (250,000 iterations) and the Web Crypto API. <a href="/security">Open Encryption Vault</a></li>
      <li><strong>Instant OTP Delivery:</strong> Receive one-time verification codes automatically with a 1-click copy bar.</li>
      <li><strong>Sandboxed HTML &amp; Tracker Blocking:</strong> Messages are sanitized with DOMPurify and rendered with remote tracking pixels blocked by default.</li>
      <li><strong>Custom Domains:</strong> Verify live MX and TXT DNS records and route mail via Cloudflare Email Workers. <a href="/domains">Manage Custom Domains</a></li>
    </ul>
  </section>
  <section>
    <h2>How temporary encrypted email works</h2>
    <ol>
      <li><strong>Generate:</strong> Copy a fresh disposable address on a verified short domain, or edit a custom username for free.</li>
      <li><strong>Receive:</strong> Incoming OTPs and signup links stream straight to your inbox over HTTPS.</li>
      <li><strong>Protect or delete:</strong> Vault Lock protects saved copies in your browser. The site can request inbox deletion, but provider cleanup is best-effort.</li>
    </ol>
  </section>
  <section>
    <h2>Choose an email address based on what you need</h2>
    <p>A temporary inbox is for low-risk, short-lived interactions. Use an address you control long term whenever you may need future messages or account recovery.</p>
    <table>
      <thead><tr><th>Situation</th><th>Better fit</th><th>Why</th></tr></thead>
      <tbody>
        <tr><td>One-time download or low-risk signup</td><td>Temporary inbox</td><td>Losing access later should not matter.</td></tr>
        <tr><td>Subscriptions, receipts, or password resets</td><td>Long-term alias</td><td>You may need future messages or recovery links.</td></tr>
        <tr><td>Banking, health, work, or identity accounts</td><td>Permanent email account</td><td>Important accounts need durable access and recovery.</td></tr>
        <tr><td>Testing a system you are authorized to use</td><td>Temporary or dedicated test address</td><td>Keep test messages separate from your personal inbox.</td></tr>
      </tbody>
    </table>
    <p>Vault Lock encrypts saved copies in your browser; it does not encrypt incoming mail at the delivery provider. Expiry asks the provider to remove an inbox, but provider cleanup is best-effort.</p>
    <p><a href="/guides/using-temporary-email-safely">Read the temporary email safety guide</a></p>
  </section>
  <section>
    <h2>Guides on email privacy &amp; domain routing</h2>
    <p><a href="/guides">View all ${GUIDE_ARTICLES.length} privacy guides</a></p>
    ${featured}
  </section>
  <section>
    <h2>Frequently asked questions</h2>
    ${faqs}
  </section>
</section>`;
  } else if (page === 'domains') {
    mainHtml = `<section class="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-10 space-y-6">
  <h1 class="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Custom domains &amp; live DNS verification</h1>
  <p class="text-lg text-slate-600 dark:text-slate-400">Connect your own domain for reliable signup testing and higher deliverability. Generate TXT verification tokens, check live MX records in real time, and route incoming mail using Cloudflare Email Workers.</p>
  <section>
    <h2>How custom domain email routing works</h2>
    <p>Add your domain or subdomain, publish the TXT ownership token and MX/SPF/DMARC records at your registrar (such as Cloudflare or GoDaddy), and verify live public DNS directly from TempMailGen.in.</p>
  </section>
  <section>
    <h2>Verified public short domains included free</h2>
    <p>If you do not have a custom domain yet, switch freely across curated MX-verified short public domains from the main <a href="/">temporary inbox</a> with zero sign-up required.</p>
  </section>
  <section>
    <h2>Cloudflare Email Worker integration</h2>
    <p>Deploy our lightweight Email Worker snippet to forward incoming messages from your custom domain securely over HTTPS to your authenticated inbound webhook endpoint.</p>
  </section>
</section>`;
  } else if (page === 'security') {
    mainHtml = `<section class="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-10 space-y-6">
  <h1 class="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Browser-side encryption for saved messages</h1>
  <p class="text-lg text-slate-600 dark:text-slate-400">Vault Lock encrypts saved message copies and exported backups locally in your browser. Incoming mail is handled by the delivery provider first, so this is not end-to-end encryption.</p>
  <section>
    <h2>Cryptographic specifications</h2>
    <ul>
      <li><strong>Cipher:</strong> AES-256-GCM authenticated encryption via the native Web Crypto API.</li>
      <li><strong>Key Derivation:</strong> PBKDF2-SHA-256 with 250,000 iterations and a unique 16-byte random salt per encryption pass.</li>
      <li><strong>Nonce / IV:</strong> Unique 12-byte initialization vector generated via crypto.getRandomValues.</li>
      <li><strong>Portable Backups:</strong> Export and restore encrypted .cipherbox archives offline on any device.</li>
      <li><strong>Safe HTML Viewing:</strong> Every message passes through DOMPurify into a script-free sandboxed iframe with remote tracking images blocked by default.</li>
    </ul>
  </section>
  <p><a href="/">Return to temporary inbox</a></p>
</section>`;
  } else if (page === 'guides' && article) {
    const sections = article.sections
      .map(
        (s) =>
          `<section class="mt-8"><h2 class="font-display text-xl font-semibold text-slate-900 dark:text-white">${escapeHtml(s.heading)}</h2><p class="mt-3 text-base leading-relaxed text-slate-700 dark:text-slate-300">${escapeHtml(s.body)}</p></section>`
      )
      .join('\n');
    const related = GUIDE_ARTICLES.filter((a) => a.id !== article.id && a.category === article.category)
      .slice(0, 3)
      .map((r) => `<li><a href="${escapeHtml(getPagePath('guides', r))}">${escapeHtml(r.title)}</a></li>`)
      .join('\n');
    mainHtml = `<article class="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10">
  <p class="text-sm"><a href="/guides">← Back to all ${GUIDE_ARTICLES.length} guides</a></p>
  <p class="mt-6 text-xs text-slate-500">${escapeHtml(article.category)} · ${escapeHtml(article.readTime)} · ${escapeHtml(article.published)}</p>
  <h1 class="mt-3 font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">${escapeHtml(article.title)}</h1>
  <p class="mt-4 text-lg leading-relaxed text-slate-600 dark:text-slate-400">${escapeHtml(article.summary)}</p>
  ${sections}
  ${related ? `<section class="mt-12"><h3>Related reading in ${escapeHtml(article.category)}</h3><ul>${related}</ul></section>` : ''}
</article>`;
  } else if (page === 'guides') {
    const list = GUIDE_ARTICLES.map(
      (a) =>
        `<article class="border border-slate-200 dark:border-slate-800 rounded-xl p-6"><p class="text-xs text-slate-500">${escapeHtml(a.category)} · ${escapeHtml(a.readTime)}</p><h2 class="mt-2 font-display text-xl font-semibold"><a href="${escapeHtml(getPagePath('guides', a))}">${escapeHtml(a.title)}</a></h2><p class="mt-2 text-sm text-slate-600 dark:text-slate-400">${escapeHtml(a.summary)}</p></article>`
    ).join('\n');
    mainHtml = `<section class="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10">
  <h1 class="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Practical guides on email privacy, encryption &amp; DNS</h1>
  <p class="mt-4 text-base text-slate-600 dark:text-slate-400 max-w-2xl">Find practical guides on inbox hygiene, phishing defense, client-side Web Crypto encryption, custom domain routing, and authorized email testing.</p>
  <div class="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">${list}</div>
</section>`;
  } else if (page === 'faq') {
    const items = FAQ_ENTRIES.map(
      (q) =>
        `<section class="py-5 border-b border-slate-200 dark:border-slate-800"><h2 class="text-lg font-semibold text-slate-900 dark:text-white">${escapeHtml(q.question)}</h2><p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">${escapeHtml(q.answer)}</p></section>`
    ).join('\n');
    mainHtml = `<section class="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10">
  <h1 class="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Frequently asked questions</h1>
  <p class="mt-3 text-base text-slate-600 dark:text-slate-400">Clear answers about disposable email delivery, client-side AES-256-GCM Vault Lock, custom domains, and acceptable use policies.</p>
  <div class="mt-8">${items}</div>
</section>`;
  } else if (page === 'contact') {
    mainHtml = `<section class="max-w-2xl mx-auto px-4 sm:px-6 pt-12 pb-10 space-y-5">
  <h1 class="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">Contact &amp; Support</h1>
  <p class="text-base text-slate-600 dark:text-slate-400">Questions about custom domain DNS setup, abuse reporting, privacy inquiries, or partnerships? Send us a message using the interactive form below.</p>
  <p class="text-sm text-slate-600 dark:text-slate-400">Prefer email? Contact us at <a href="mailto:support@tempmailgen.in">support@tempmailgen.in</a>.</p>
  <p class="text-sm text-slate-600 dark:text-slate-400">You can also explore our <a href="/guides">privacy guides</a> or <a href="/faq">FAQ</a> for instant answers.</p>
</section>`;
  } else {
    const doc = LEGAL_DOCUMENTS[page];
    const sections = doc.sections
      .map(
        (s) =>
          `<section class="mt-8"><h2 class="font-display text-lg font-semibold text-slate-900 dark:text-white">${escapeHtml(s.heading)}</h2><p class="mt-2.5 text-base leading-relaxed text-slate-700 dark:text-slate-300">${escapeHtml(s.body)}</p></section>`
      )
      .join('\n');
    mainHtml = `<article class="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10">
  <p class="text-xs text-slate-500">${escapeHtml(doc.updated)}</p>
  <h1 class="mt-2 font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">${escapeHtml(doc.title)}</h1>
  ${sections}
</article>`;
  }

  return `${renderNavHeader()}\n<main class="flex-1">\n${mainHtml}\n</main>\n${renderFooter()}`;
}

export function injectRouteSeoIntoHtml(
  templateHtml: string,
  page: ActivePage,
  article?: GuideArticle | null,
  origin = SITE_ORIGIN,
  gscToken = ''
): string {
  const meta = getRouteMeta(page, article, origin);
  const safeGsc = /^[a-zA-Z0-9_-]{10,128}$/.test(gscToken) ? gscToken : '';
  const jsonLd = buildStructuredDataJson(page, article, origin);
  const bodyHtml = renderPreRenderedBody(page, article);

  let html = templateHtml;

  // Replace <title>
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);

  // Replace meta description
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );

  // Replace meta keywords
  html = html.replace(
    /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="keywords" content="${escapeHtml(meta.keywords)}" />`
  );

  // Replace OpenGraph tags
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${meta.ogType}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );

  // Replace Twitter tags
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
  );

  // Inject self-referencing canonical + og:url
  html = html.replace(
    '<!-- CANONICAL_LINK -->',
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />\n    <meta property="og:url" content="${escapeHtml(meta.canonical)}" />`
  );

  // Inject GSC verification meta tag when configured
  if (safeGsc) {
    html = html.replace(
      '<!-- GSC_VERIFICATION_META -->',
      `<meta name="google-site-verification" content="${safeGsc}" />`
    );
  }

  // Inject route-specific Schema.org JSON-LD
  html = html.replace('<!-- PAGE_JSON_LD -->', jsonLd);

  // Inject pre-rendered semantic HTML inside <div id="root">...</div>
  html = html.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);

  return html;
}

export function getAllCleanSitemapPaths(): Array<{ path: string; priority: string; changefreq: string }> {
  const staticEntries: Array<{ path: string; priority: string; changefreq: string }> = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/domains', priority: '0.9', changefreq: 'weekly' },
    { path: '/security', priority: '0.9', changefreq: 'weekly' },
    { path: '/guides', priority: '0.9', changefreq: 'weekly' },
    { path: '/faq', priority: '0.8', changefreq: 'monthly' },
    { path: '/about', priority: '0.6', changefreq: 'monthly' },
    { path: '/contact', priority: '0.6', changefreq: 'monthly' },
    { path: '/privacy', priority: '0.5', changefreq: 'yearly' },
    { path: '/terms', priority: '0.5', changefreq: 'yearly' },
    { path: '/cookies', priority: '0.5', changefreq: 'yearly' },
  ];

  const articleEntries = GUIDE_ARTICLES.map((a) => ({
    path: getPagePath('guides', a),
    priority: '0.8',
    changefreq: 'monthly',
  }));

  return [...staticEntries, ...articleEntries];
}
