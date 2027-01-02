import { ArrowRight, ChevronDown } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { FAQ_ENTRIES, GUIDE_ARTICLES, type GuideArticle } from '../data/content';
import { PLATFORM_LANDINGS } from '../data/platformLandings';
import type { ActivePage } from '../types';
import { getPagePath } from '../lib/routes';

interface HomeEditorialProps {
  onNavigate: (page: ActivePage) => void;
  onOpenArticle: (article: GuideArticle) => void;
}

export function HomeEditorial({ onNavigate, onOpenArticle }: HomeEditorialProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleLink = (e: MouseEvent<HTMLAnchorElement>, page: ActivePage) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleArticleLink = (e: MouseEvent<HTMLAnchorElement>, article: GuideArticle) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onOpenArticle(article);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-20 pt-14 pb-6">
      {/* 01. Capabilities & Mechanism (Asymmetric Bento Grid) */}
      <section aria-labelledby="capabilities-heading" className="border-t border-slate-200 dark:border-slate-800/80 pt-14">
        <div className="max-w-2xl">
          <h2
            id="capabilities-heading"
            className="font-display balance-text text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Built to replace cluttered disposable mail websites
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Keep your personal inbox quiet with instant email delivery, client-side cryptography, and clean HTML isolation—without pop-ups or forced sign-ups.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-12 gap-5">
          <article className="md:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                01 · Client-side cryptography
              </p>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">
                AES-256-GCM Vault Lock directly in your browser
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
                Turn on Vault Lock to encrypt saved emails using PBKDF2-SHA-256 (250,000 iterations) and the native Web Crypto API. Export portable <span className="font-mono">.cipherbox</span> archives and restore them offline on any device without trusting a cloud password store.
              </p>
            </div>
            <div className="mt-6">
              <a
                href="/security"
                onClick={(e) => handleLink(e, 'security')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <span>Open Encryption Vault</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </article>

          <article className="md:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                02 · Real-time delivery
              </p>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">
                Server-sent push updates &amp; OTP detection
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                New verification emails push straight to your open tab within seconds. One-time passcodes are automatically pulled out into a one-click copy bar so you never hunt through long HTML templates.
              </p>
            </div>
          </article>

          <article className="md:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                03 · Safe viewing
              </p>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">
                Sandboxed HTML &amp; tracker blocking
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Every message passes through DOMPurify before entering a script-free iframe. Remote images stay blocked by default to prevent invisible read-receipt tracking pixels.
              </p>
            </div>
          </article>

          <article className="md:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                04 · Domain ownership
              </p>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">
                Custom domains with live DNS verification
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
                Connect your own domain for reliable signup testing and higher deliverability. Generate TXT verification tokens, check live MX records in real time, and deploy the included Cloudflare Email Worker script in minutes.
              </p>
            </div>
            <div className="mt-6">
              <a
                href="/domains"
                onClick={(e) => handleLink(e, 'domains')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <span>Manage Custom Domains</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </article>
        </div>
      </section>

      {/* 02. How It Works */}
      <section aria-labelledby="how-heading" className="border-t border-slate-200 dark:border-slate-800/80 pt-14">
        <h2
          id="how-heading"
          className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
        >
          How temporary encrypted email works
        </h2>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              num: '01. Generate',
              title: 'Copy a fresh address instantly',
              body: 'A working disposable address is ready the moment you open the page. Choose a custom prefix, pick a connected domain, or scan the QR code to send mail from your phone.',
            },
            {
              num: '02. Receive',
              title: 'Read verification mail safely',
              body: 'Incoming messages stream straight to your inbox over HTTPS. One-time codes appear ready to copy, while HTML bodies stay sandboxed with tracking pixels blocked.',
            },
            {
              num: '03. Encrypt or shred',
              title: 'Protect archives or erase traces',
              body: 'Lock important test messages with AES-256-GCM Vault Lock, download an encrypted backup, or shred the entire inbox session with a single click.',
            },
          ].map((step) => (
            <div key={step.num} className="space-y-2">
              <p className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400 tabular-nums">
                {step.num}
              </p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {step.title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 03. Feature Comparison Matrix */}
      <section aria-labelledby="compare-heading" className="border-t border-slate-200 dark:border-slate-800/80 pt-14">
        <div className="max-w-2xl">
          <h2
            id="compare-heading"
            className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            How TempMailGen.in compares to basic temp-mail sites
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Designed around privacy engineering, fast reading performance, and clean UX without intrusive pop-ups.
          </p>
        </div>

        <div className="mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[540px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs text-slate-600 dark:text-slate-400">
                <th className="py-3.5 px-5 font-semibold">Capability</th>
                <th className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">TempMailGen.in</th>
                <th className="py-3.5 px-5 font-semibold">Standard Temp Mail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {[
                ['1-Click Copy + 1s Auto-Refresh', 'Free · OTP pushes in ~1 second', 'Manual or slow refresh'],
                ['Custom Email Name (myname@...)', 'Free · Edit inline anytime', 'Paid premium plan only'],
                ['Expiry Options (10m / 1h / 24h)', 'Free · Live countdown + Extend', 'Fixed 10 minutes only'],
                ['Short Live Domains', 'Free · 29+ short verified domains', '1–2 blocked domains'],
                ['Local Inbox Encryption', 'Free · AES-256-GCM (PBKDF2 250k)', 'Plaintext browser storage'],
                ['Custom Domain Routing', 'Free · Live MX/TXT DNS + Worker', 'Paid upsell or unavailable'],
                ['HTML Email Safety & Trackers', 'Free · DOMPurify + tracker block', 'Direct DOM / tracking pixels'],
              ].map(([feature, ours, theirs]) => (
                <tr key={feature}>
                  <td className="py-3.5 px-5 font-medium text-slate-900 dark:text-white">{feature}</td>
                  <td className="py-3.5 px-5 text-blue-700 dark:text-blue-400 font-medium">{ours}</td>
                  <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400">{theirs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="platform-guide-heading" className="border-t border-slate-200 dark:border-slate-800/80 pt-14">
        <h2
          id="platform-guide-heading"
          className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
        >
          Temporary email guides by platform
        </h2>
        <div className="mt-5 flex flex-wrap gap-3">
          {PLATFORM_LANDINGS.map((platform) => (
            <a
              key={platform.slug}
              href={`/temp-mail-for/${platform.slug}`}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-blue-700 dark:text-blue-400 hover:border-blue-400 dark:hover:border-blue-600"
            >
              {platform.name} temp mail
            </a>
          ))}
        </div>
      </section>

      {/* 04. Featured Privacy Guides (Organic SEO Authority) */}
      <section aria-labelledby="guides-preview-heading" className="border-t border-slate-200 dark:border-slate-800/80 pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2
              id="guides-preview-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Guides on email privacy &amp; domain routing
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Practical walkthroughs written for everyday privacy and QA engineering teams.
            </p>
          </div>
          <a
            href="/guides"
            onClick={(e) => handleLink(e, 'guides')}
            className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            View all {GUIDE_ARTICLES.length} guides
          </a>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
          {GUIDE_ARTICLES.slice(0, 4).map((article) => (
            <a
              key={article.id}
              href={getPagePath('guides', article)}
              onClick={(e) => handleArticleLink(e, article)}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 rounded-xl p-6 transition-colors flex flex-col justify-between"
            >
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {article.category} · {article.readTime}
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                  {article.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {article.summary}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400">
                Read guide <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* 05. FAQ Accordion (Matches Schema.org FAQPage JSON-LD) */}
      <section aria-labelledby="faq-preview-heading" className="border-t border-slate-200 dark:border-slate-800/80 pt-14">
        <div className="max-w-3xl">
          <h2
            id="faq-preview-heading"
            className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Frequently asked questions
          </h2>
          <div className="mt-8 divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
            {FAQ_ENTRIES.slice(0, 6).map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left"
                  >
                    <span className="text-base font-medium text-slate-900 dark:text-white">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 pr-6">
                      {item.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
