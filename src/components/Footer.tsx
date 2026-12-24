import { Moon, Sun } from 'lucide-react';
import type { ActivePage } from '../types';

interface FooterProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onNavigate: (page: ActivePage) => void;
}

export function Footer({ darkMode, onToggleTheme, onNavigate }: FooterProps) {
  const go = (page: ActivePage) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <button
              type="button"
              onClick={() => go('home')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
            >
              TempMailGen.in
            </button>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-sm">
              Private disposable email with instant push delivery, optional client-side AES-256-GCM encryption, and custom domain DNS management.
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
                <button type="button" onClick={() => go('home')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Temporary Inbox
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('domains')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Custom Domains
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('security')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Encryption Vault
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Resources</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => go('guides')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Privacy Guides
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('faq')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  FAQ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('about')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('contact')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Contact
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Legal &amp; Policies</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => go('privacy')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('terms')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Terms of Service
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('cookies')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
                  Cookie Policy
                </button>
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
