import type { PlatformLanding } from '../data/platformLandings';

interface PlatformLandingViewProps {
  platform: PlatformLanding;
}

export function PlatformLandingView({ platform }: PlatformLandingViewProps) {
  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 pb-12 space-y-10">
      <section>
        <h1 className="font-display balance-text text-[clamp(1.9rem,3.5vw,2.75rem)] font-bold tracking-tight text-slate-900 dark:text-white">
          Free temporary email for {platform.name}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-600 dark:text-slate-400">
          {platform.intro}
        </p>
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          For accounts you need to keep or recover, use an email address you control long term.
        </p>
      </section>

      <section aria-labelledby="platform-temp-mail-how">
        <h2
          id="platform-temp-mail-how"
          className="font-display text-xl font-semibold text-slate-900 dark:text-white"
        >
          How to use this temporary inbox
        </h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          <li>Copy the address from the live inbox above.</li>
          <li>Use it only for a signup or verification test where temporary email is permitted.</li>
          <li>Keep this page open to see incoming mail and copy a detected code.</li>
        </ol>
        <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Delivery depends on the sender and whether the recipient domain accepts disposable email.
          TempMailGen.in is an independent service and is not affiliated with {platform.name}.
        </p>
      </section>

      <section aria-labelledby="platform-temp-mail-faq">
        <h2
          id="platform-temp-mail-faq"
          className="font-display text-xl font-semibold text-slate-900 dark:text-white"
        >
          Frequently asked questions
        </h2>
        <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {platform.faqs.map((faq) => (
            <section key={faq.question} className="py-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{faq.question}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{faq.answer}</p>
            </section>
          ))}
        </div>
      </section>
    </article>
  );
}
