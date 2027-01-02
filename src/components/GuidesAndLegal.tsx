import { useMemo, useState, type FormEvent, type MouseEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Search } from 'lucide-react';
import { FAQ_ENTRIES, GUIDE_ARTICLES, LEGAL_DOCUMENTS, type GuideArticle } from '../data/content';
import { getPagePath } from '../lib/routes';

interface GuidesViewProps {
  activeArticle: GuideArticle | null;
  onSelectArticle: (article: GuideArticle | null) => void;
}

export function GuidesView({ activeArticle, onSelectArticle }: GuidesViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(GUIDE_ARTICLES.map((a) => a.category)))],
    []
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GUIDE_ARTICLES.filter((article) => {
      const matchCat = selectedCategory === 'All' || article.category === selectedCategory;
      const matchQuery =
        !q ||
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [selectedCategory, searchQuery]);

  const handleArticleLink = (event: MouseEvent<HTMLAnchorElement>, article: GuideArticle) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onSelectArticle(article);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGuidesLink = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onSelectArticle(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (activeArticle) {
    const related = GUIDE_ARTICLES.filter(
      (a) => a.id !== activeArticle.id && a.category === activeArticle.category
    ).slice(0, 3);

    return (
      <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10">
        <a
          href={getPagePath('guides')}
          onClick={handleGuidesLink}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to all {GUIDE_ARTICLES.length} guides</span>
        </a>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {activeArticle.category} · {activeArticle.readTime} · {activeArticle.published}
        </p>
        <h1 className="mt-3 font-display balance-text text-[clamp(1.9rem,3.5vw,2.75rem)] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
          {activeArticle.title}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-600 dark:text-slate-400">
          {activeArticle.summary}
        </p>

        <div className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800 space-y-8">
          {activeArticle.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                {section.heading}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-700 dark:text-slate-300">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        {related.length > 0 && (
          <div className="mt-14 pt-8 border-t border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Related reading in {activeArticle.category}
            </h3>
            <div className="mt-4 space-y-3">
              {related.map((item) => (
                <a
                  key={item.id}
                  href={getPagePath('guides', item)}
                  onClick={(event) => handleArticleLink(event, item)}
                  className="w-full text-left py-3 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 rounded-lg transition-colors flex items-center justify-between gap-4"
                >
                  <span className="text-sm font-medium text-slate-900 dark:text-white">
                    {item.title}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    {item.readTime}
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}
      </article>
    );
  }

  return (
    <section aria-label="Privacy and Email Security Guides" className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <h1 className="font-display balance-text text-[clamp(1.9rem,3.5vw,2.75rem)] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
            Practical guides on email privacy, encryption &amp; DNS
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
            Find practical guides on inbox hygiene, phishing defense, client-side Web Crypto encryption, custom domain routing, and authorized email testing.
          </p>
        </div>
        <div className="lg:col-span-5">
          <div className="aspect-[4/3] lg:h-full w-full rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800">
            <img
              src="/src/assets/images/privacy_workspace_editorial_1798103195326.jpg"
              alt="Calm minimalist architectural desk workspace"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Interactive Category Filter + Search */}
      <div className="mt-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg self-start">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search articles"
            aria-label="Search blog articles"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        Showing {filteredArticles.length} of {GUIDE_ARTICLES.length} articles
      </p>

      {filteredArticles.length === 0 ? (
        <div className="mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900 dark:text-white">No articles matched your filter</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            className="mt-3 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredArticles.map((article) => (
            <a
              key={article.id}
              href={getPagePath('guides', article)}
              onClick={(event) => handleArticleLink(event, article)}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 rounded-xl p-6 transition-colors flex flex-col justify-between"
            >
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {article.category} · {article.readTime} · {article.published}
                </p>
                <h2 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white leading-snug">
                  {article.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {article.summary}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400">
                Read full article <ArrowRight className="w-4 h-4" />
              </span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

export function FaqPageView() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section aria-label="Frequently Asked Questions" className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10">
      <h1 className="font-display balance-text text-[clamp(1.9rem,3.5vw,2.75rem)] font-bold tracking-tight text-slate-900 dark:text-white">
        Frequently asked questions
      </h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
        Clear answers about disposable email delivery, client-side AES-256-GCM Vault Lock, custom domains, and acceptable use policies.
      </p>

      <div className="mt-10 divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
        {FAQ_ENTRIES.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={item.question}>
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : idx)}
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
    </section>
  );
}

export function LegalPageView({ docKey }: { docKey: 'privacy' | 'terms' | 'cookies' | 'about' }) {
  const doc = LEGAL_DOCUMENTS[docKey];
  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10">
      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{doc.updated}</p>
      <h1 className="mt-2 font-display text-[clamp(1.9rem,3.5vw,2.75rem)] font-bold tracking-tight text-slate-900 dark:text-white">
        {doc.title}
      </h1>
      <div className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800 space-y-8">
        {doc.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {section.heading}
            </h2>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </article>
  );
}

export function ContactPageView() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('General Support');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ ticketId: string; message: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid reply email address.');
      return;
    }
    if (message.trim().length < 15) {
      setError('Please include at least 15 characters describing your question.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), topic, message: message.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit your message. Please try again.');
      } else {
        setReceipt({ ticketId: data.ticketId, message: data.message });
        setName('');
        setEmail('');
        setMessage('');
      }
    } catch {
      setError('Network error submitting form. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="Contact TempMailGen.in" className="max-w-2xl mx-auto px-4 sm:px-6 pt-12 pb-10">
      <h1 className="font-display text-[clamp(1.9rem,3.5vw,2.75rem)] font-bold tracking-tight text-slate-900 dark:text-white">
        Contact &amp; Support
      </h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
        Questions about custom domain DNS setup, abuse reporting, privacy inquiries, or partnerships? Send us a message below.
      </p>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Prefer email? Contact us at{' '}
        <a
          href="mailto:support@tempmailgen.in"
          className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
        >
          support@tempmailgen.in
        </a>
        .
      </p>

      {receipt ? (
        <div className="mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
            <h2 className="font-display text-lg font-semibold">Message received</h2>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {receipt.message}
          </p>
          <p className="mt-3 text-xs text-slate-500 font-mono tabular-nums">
            Reference ID: {receipt.ticketId}
          </p>
          <button
            type="button"
            onClick={() => setReceipt(null)}
            className="mt-5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Send another message
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Reply email
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-topic" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Topic
            </label>
            <select
              id="contact-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            >
              <option>General Support</option>
              <option>Custom Domain Setup</option>
              <option>Privacy &amp; Data Inquiry</option>
              <option>Abuse Report</option>
              <option>Partnerships</option>
            </select>
          </div>

          <div>
            <label htmlFor="contact-message" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Message
            </label>
            <textarea
              id="contact-message"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              placeholder="How can we help?"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-60"
          >
            {submitting ? 'Sending…' : 'Send Message'}
          </button>
        </form>
      )}
    </section>
  );
}
