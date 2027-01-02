import type { MouseEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { ActivePage } from '../types';
import { getPagePath } from '../lib/routes';

interface FooterProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onNavigate: (page: ActivePage) => void;
}

export function Footer({ darkMode, onToggleTheme, onNavigate }: FooterProps) {
  const go = (e: MouseEvent<HTMLAnchorElement>, page: ActivePage) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <a
              href="/"
              onClick={(e) => go(e, 'home')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
            >
              TempMailGen.in
            </a>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-sm">
              Private disposable email with instant push delivery, optional client-side AES-256-GCM encryption, and custom domain DNS management.
            </p>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Support:{' '}
              <a
                href="mailto:support@tempmailgen.in"
                className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                support@tempmailgen.in
              </a>
            </p>
            <button
              type="button"
              onClick={onToggleTheme}
              className="mt-5 inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light appearance' : 'Dark appearance'}</span>
            </button>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Product</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <a href={getPagePath('home')} onClick={(e) => go(e, 'home')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Temporary Inbox
                </a>
              </li>
              <li>
                <a href={getPagePath('domains')} onClick={(e) => go(e, 'domains')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Custom Domains
                </a>
              </li>
              <li>
                <a href={getPagePath('security')} onClick={(e) => go(e, 'security')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Encryption Vault
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Resources</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <a href={getPagePath('guides')} onClick={(e) => go(e, 'guides')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Privacy Guides
                </a>
              </li>
              <li>
                <a href={getPagePath('faq')} onClick={(e) => go(e, 'faq')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  FAQ
                </a>
              </li>
              <li>
                <a href={getPagePath('about')} onClick={(e) => go(e, 'about')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  About Us
                </a>
              </li>
              <li>
                <a href={getPagePath('contact')} onClick={(e) => go(e, 'contact')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Legal &amp; Policies</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <a href={getPagePath('privacy')} onClick={(e) => go(e, 'privacy')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href={getPagePath('terms')} onClick={(e) => go(e, 'terms')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Terms of Service
                </a>
              </li>
              <li>
                <a href={getPagePath('cookies')} onClick={(e) => go(e, 'cookies')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Cookie Policy
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <p className="tabular-nums">© 2026 TempMailGen.in. All rights reserved.</p>
          <p>Zero-registration disposable mail · Client-side AES-256-GCM encryption</p>
        </div>
      </div>
    </footer>
  );
}
