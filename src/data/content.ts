import { ARTICLES_PART_A } from './articlesPartA';
import { ARTICLES_PART_B } from './articlesPartB';

export interface GuideArticle {
  id: string;
  category: string;
  title: string;
  readTime: string;
  published: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export const GUIDE_ARTICLES: GuideArticle[] = [
  {
    id: 'protect-primary-inbox',
    category: 'Inbox Hygiene',
    title: 'How to protect your primary email from spam and data breaches',
    readTime: '5 min read',
    published: 'Updated 2026',
    summary:
      'A practical guide to separating high-trust financial accounts from one-time downloads, trials, and public forums.',
    sections: [
      {
        heading: 'Why a single email address creates unnecessary exposure',
        body: 'Most people use the same email address for banking, work logins, retail newsletters, and quick software trials. When any low-priority service suffers a credential leak or sells a marketing list, that shared identifier becomes a target for phishing waves and automated spam across your most important inbox.',
      },
      {
        heading: 'Sort services into three risk tiers',
        body: 'Keep your primary address strictly for banking, government services, and personal communication. Use long-term aliases for recurring subscriptions you may need to recover later. Reserve disposable temporary addresses for single-use verification codes, gated PDFs, free trials, and forum discussions you do not plan to revisit.',
      },
      {
        heading: 'Pair disposable emails with automatic expiration',
        body: 'Clearing old verification messages removes unnecessary personal data from circulation. With automatic self-destruct windows and immediate shred controls, you reduce the chance that an old signup link or login token sits exposed indefinitely.',
      },
    ],
  },
  {
    id: 'aes-256-browser-encryption',
    category: 'Cryptography',
    title: 'Understanding client-side AES-256-GCM inbox encryption',
    readTime: '6 min read',
    published: 'Updated 2026',
    summary:
      'Why browser-native Web Crypto encryption keeps saved verification emails unreadable without your passphrase.',
    sections: [
      {
        heading: 'What zero-knowledge storage means in practice',
        body: 'Traditional temporary mail websites store readable messages directly in browser storage or shared caches. When you activate Vault Lock on TempMailGen.in, your browser converts stored messages into authenticated ciphertext before anything is written locally or exported to disk.',
      },
      {
        heading: 'PBKDF2 key stretching and authenticated encryption',
        body: 'Every encryption pass uses a fresh 16-byte cryptographic salt and runs PBKDF2 with 250,000 SHA-256 iterations to turn your passphrase into a 256-bit AES-GCM key. A unique 12-byte initialization vector (IV) ensures that encrypting the same message twice never produces identical ciphertext.',
      },
      {
        heading: 'Portable encrypted backups without accounts',
        body: 'Because the decryption key is derived on demand in your browser, you can download a .cipherbox backup file, move to another computer, and unlock your archived verification emails without creating a cloud account or trusting a third-party password server.',
      },
    ],
  },
  {
    id: 'custom-domain-dns-setup',
    category: 'Custom Domains',
    title: 'Setting up a custom disposable email domain with Cloudflare DNS',
    readTime: '7 min read',
    published: 'Updated 2026',
    summary:
      'Avoid public domain blocklists by connecting your own domain with MX, TXT, SPF, and DMARC records in under ten minutes.',
    sections: [
      {
        heading: 'Why custom domains improve verification reliability',
        body: 'Some websites reject well-known public disposable domains during signup testing. Routing mail through a dedicated subdomain you own—such as mail.yourdomain.com—gives QA teams, freelancers, and privacy-conscious users reliable delivery while keeping personal addresses hidden.',
      },
      {
        heading: 'Required DNS records explained',
        body: 'First, add the TXT ownership verification token to prove control of the domain. Second, configure MX records pointing to your inbound email router such as Cloudflare Email Routing. Third, publish an SPF record restricting sending rights and a DMARC record with a clear reporting policy to maintain strong sender reputation.',
      },
      {
        heading: 'Forwarding messages through a signed webhook',
        body: 'Deploy the provided Cloudflare Email Worker script with a strong INBOUND_WEBHOOK_SECRET environment variable. Whenever mail arrives at your domain, the worker signs the request and forwards the structured payload straight to your TempMailGen.in endpoint in milliseconds.',
      },
    ],
  },
  {
    id: 'qa-testing-workflows',
    category: 'Developer Guide',
    title: 'Using disposable addresses for software QA and signup testing',
    readTime: '4 min read',
    published: 'Updated 2026',
    summary:
      'Streamline testing for one-time passcodes, password reset links, and HTML email rendering across light and dark themes.',
    sections: [
      {
        heading: 'Fast feedback without polluting staging mailboxes',
        body: 'Creating dozens of plus-addressed Gmail accounts makes staging tests slow and difficult to isolate. Generating fresh temporary addresses per test run keeps every verification token cleanly separated and ready for instant inspection.',
      },
      {
        heading: 'Inspect HTML rendering and tracking pixels safely',
        body: 'Use the built-in plain text toggle, sandboxed HTML preview, and remote image blocker to verify that your transactional emails remain legible even when a recipient blocks external assets or prefers dark mode.',
      },
      {
        heading: 'Verify delivery pipelines with repeatable encryption tests',
        body: 'Combine custom domain aliases with local encrypted exports to keep audit snapshots of test runs for compliance reviews without retaining sensitive plaintext customer records on developer laptops.',
      },
    ],
  },
  {
    id: 'spot-phishing-emails',
    category: 'Email Security',
    title: 'Ten warning signs that help you spot phishing emails instantly',
    readTime: '6 min read',
    published: 'Updated 2026',
    summary:
      'Learn how attackers disguise sender domains, abuse urgency, and hide malicious redirects inside legitimate-looking HTML emails.',
    sections: [
      {
        heading: 'Inspect the actual sender domain, not the display name',
        body: 'Display names can be set to anything, including a bank or software vendor you trust. Always check the full address inside angle brackets and watch for lookalike characters such as swapping an "l" with a "1" or adding extra hyphens to the root domain.',
      },
      {
        heading: 'Recognize artificial urgency and credential requests',
        body: 'Phishing campaigns rely on fear—warning that an account will be suspended within hours unless you verify a password or billing card immediately. Legitimate providers direct you to sign in manually through their official website instead of demanding credentials from an email link.',
      },
      {
        heading: 'Preview messages safely without running active scripts',
        body: 'Opening suspicious mail in plain text or a script-free sandboxed viewer prevents hidden code and tracking pixels from confirming your address is active. Never download unexpected invoices or archive attachments from unverified senders.',
      },
    ],
  },
  {
    id: 'how-email-tracking-pixels-work',
    category: 'Email Security',
    title: 'How invisible email tracking pixels work and how to block them',
    readTime: '5 min read',
    published: 'Updated 2026',
    summary:
      'Understand how 1x1 remote images leak open times, approximate location, and device details—and why blocking them by default matters.',
    sections: [
      {
        heading: 'What happens when a remote image loads automatically',
        body: 'Marketing platforms embed tiny transparent images tied to a unique URL for each recipient. The moment your email client fetches that image from the sender server, it reveals the exact time you opened the message, your IP address, and the type of device or browser used.',
      },
      {
        heading: 'Why default image blocking restores recipient control',
        body: 'Blocking external images until you explicitly approve them stops silent tracking without interfering with text or verification codes. You still see the full message content and can opt in to loading images only for senders you trust.',
      },
      {
        heading: 'Extra privacy from disposable addresses',
        body: 'Even if a newsletter tracks engagement inside a temporary inbox, the data cannot be linked back to your real name, employer, or long-term email profile.',
      },
    ],
  },
  {
    id: 'spf-dkim-dmarc-explained',
    category: 'Custom Domains',
    title: 'SPF, DKIM, and DMARC explained in plain English',
    readTime: '7 min read',
    published: 'Updated 2026',
    summary:
      'A straightforward walkthrough of the three DNS authentication records that protect domains from spoofing and improve deliverability.',
    sections: [
      {
        heading: 'SPF defines which servers may send mail',
        body: 'Sender Policy Framework is a single TXT record listing the IP addresses or mail providers authorized to send emails on behalf of your domain. Receiving servers check this list to flag messages sent from unauthorized sources.',
      },
      {
        heading: 'DKIM adds a cryptographic signature to every message',
        body: 'DomainKeys Identified Mail attaches a tamper-evident digital signature to outgoing headers. Recipients verify that signature using a public key stored in your DNS, confirming the message was not altered in transit.',
      },
      {
        heading: 'DMARC tells receivers what to do on failure',
        body: 'DMARC connects SPF and DKIM together and publishes a clear policy—none, quarantine, or reject—instructing mail providers how to handle forged emails claiming to come from your domain.',
      },
    ],
  },
  {
    id: 'disposable-vs-alias-email',
    category: 'Inbox Hygiene',
    title: 'Disposable email vs. email aliases: which option should you use?',
    readTime: '5 min read',
    published: 'Updated 2026',
    summary:
      'Compare temporary self-destructing inboxes with permanent forwarding aliases so every online account gets the right level of privacy.',
    sections: [
      {
        heading: 'When a temporary inbox is the smarter choice',
        body: 'Disposable addresses excel for short-lived interactions: claiming a coupon, reading a gated whitepaper, testing a signup page, or checking a one-time download link. Because the inbox expires automatically, follow-up promotions never reach you.',
      },
      {
        heading: 'When a permanent alias makes more sense',
        body: 'For online stores, SaaS tools, or subscriptions where you might need receipts or password resets six months later, choose a permanent alias that forwards to your primary inbox and can be disabled individually if it starts receiving spam.',
      },
      {
        heading: 'Combining both in a daily workflow',
        body: 'Many privacy-focused users start trials on a disposable address first. Only if they decide to keep paying for the product do they migrate the account to a dedicated long-term alias.',
      },
    ],
  },
  {
    id: 'temp-email-safe-online-shopping',
    category: 'Inbox Hygiene',
    title: 'Reducing retail marketing spam during seasonal online sales',
    readTime: '4 min read',
    published: 'Updated 2026',
    summary:
      'Keep discount codes and guest checkout confirmations organized without filling your main inbox with months of daily promotional blasts.',
    sections: [
      {
        heading: 'Guest checkouts vs. mandatory newsletter pop-ups',
        body: 'Many e-commerce sites gate first-order coupon codes behind mandatory email pop-ups that trigger dozens of follow-up emails. Using a temporary inbox lets you grab the promo code immediately without inviting long-term inbox clutter.',
      },
      {
        heading: 'Keep order receipts only where needed',
        body: 'For expensive electronics or items with warranties, always use a permanent email address so you retain proof of purchase and return labels. Reserve temporary addresses strictly for low-stakes promo codes, price alerts, and store browsing.',
      },
      {
        heading: 'Unsubscribe fatigue is real',
        body: 'Clicking unsubscribe links on sketchy marketing lists occasionally verifies that your mailbox is active. Using a disposable address removes that risk entirely because the inbox simply disappears when you finish.',
      },
    ],
  },
  {
    id: 'why-websites-require-email-verification',
    category: 'Inbox Hygiene',
    title: 'Why websites ask for email verification and how OTP codes work',
    readTime: '5 min read',
    published: 'Updated 2026',
    summary:
      'Understand the technical reasons behind verification emails, magic links, and one-time passcodes—and how to handle them safely.',
    sections: [
      {
        heading: 'Preventing automated bot registrations',
        body: 'Web services ask for email verification primarily to slow down automated bot spam and confirm that a real visitor can receive messages at the supplied address.',
      },
      {
        heading: 'How one-time passcodes improve signup UX',
        body: 'Instead of sending long clickable URLs that email scanners sometimes pre-fetch and invalidate, modern platforms rely on short 4- to 8-digit numeric codes valid for 5 to 15 minutes.',
      },
      {
        heading: 'Automatic code extraction saves time',
        body: 'When receiving test or trial OTPs inside TempMailGen.in, the parser surfaces detected numeric codes in a clean copy bar above the message body so you can verify forms without scrolling through promotional footers.',
      },
    ],
  },
  {
    id: 'what-is-pbkdf2-key-derivation',
    category: 'Cryptography',
    title: 'Why PBKDF2 key derivation matters for browser-based encryption',
    readTime: '6 min read',
    published: 'Updated 2026',
    summary:
      'Human passphrases are not cryptographic keys. Learn how PBKDF2, random salts, and high iteration counts defend against brute-force guessing.',
    sections: [
      {
        heading: 'The gap between human passwords and random keys',
        body: 'AES-256 expects 256 bits of uniform random data, while humans remember words and short phrases. A key derivation function (KDF) bridges that gap by turning variable-length passphrases into fixed-length encryption keys.',
      },
      {
        heading: 'How iteration counts slow down attackers',
        body: 'Running SHA-256 250,000 times adds only a fraction of a second for a legitimate user unlocking their vault once, but multiplies the computational cost dramatically for anyone attempting millions of offline password guesses.',
      },
      {
        heading: 'Random salts prevent precomputed tables',
        body: 'Because every encrypted archive generates a fresh 16-byte random salt, two vaults protected with the exact same passphrase still derive completely distinct cryptographic keys.',
      },
    ],
  },
  {
    id: 'html-email-sandboxing-xss',
    category: 'Email Security',
    title: 'How HTML email sandboxing stops cross-site scripting attacks',
    readTime: '6 min read',
    published: 'Updated 2026',
    summary:
      'Why webmail clients never inject untrusted HTML directly into the page DOM and how DOMPurify plus iframe sandboxing create layered defense.',
    sections: [
      {
        heading: 'Why raw HTML from strangers is risky',
        body: 'Emails can contain embedded script tags, inline event handlers like onerror, deceptive forms, or CSS overlays designed to mimic login prompts. Rendering raw markup directly inside the main application would let a malicious email hijack the page.',
      },
      {
        heading: 'Layer one: strict HTML sanitization',
        body: 'Before display, DOMPurify strips executable tags, interactive form elements, style tags, and unsafe attributes, leaving only clean layout and formatting markup.',
      },
      {
        heading: 'Layer two: isolated iframe with Content Security Policy',
        body: 'The sanitized HTML is loaded inside an iframe configured with an empty sandbox attribute and a strict CSP header that blocks scripts, fonts, form submissions, and unapproved external images—giving readers safe, crisp rendering.',
      },
    ],
  },
  {
    id: 'public-wifi-email-privacy',
    category: 'Email Security',
    title: 'Staying safe when checking temporary email on public Wi-Fi',
    readTime: '4 min read',
    published: 'Updated 2026',
    summary:
      'Simple habits for protecting verification tokens, browser tabs, and downloads when working from cafes, airports, or coworking spaces.',
    sections: [
      {
        heading: 'Always verify HTTPS encryption',
        body: 'Modern browsers indicate an encrypted TLS connection in the address bar. HTTPS keeps incoming messages and copied verification codes shielded from passive eavesdropping on shared wireless networks.',
      },
      {
        heading: 'Use Vault Lock on shared or public computers',
        body: 'If you ever step away from your laptop or test a flow on a shared workstation, lock your encrypted vault immediately so cached message previews stay unreadable behind your passphrase.',
      },
      {
        heading: 'Shred sessions before disconnecting',
        body: 'Clearing your disposable inbox before leaving a public desk removes leftover signup links and ensures the next person using the device sees nothing from your session.',
      },
    ],
  },
  {
    id: 'cloudflare-email-workers-guide',
    category: 'Custom Domains',
    title: 'Building a zero-cost custom domain mail router with Cloudflare Workers',
    readTime: '8 min read',
    published: 'Updated 2026',
    summary:
      'Step-by-step architecture for catching emails on your own domain and forwarding structured JSON payloads over a secret-authenticated webhook.',
    sections: [
      {
        heading: 'Why serverless email routing beats running Postfix',
        body: 'Self-hosting a traditional SMTP server requires constant patching, IP reputation management, TLS certificate rotation, and open port maintenance. Cloudflare Email Routing handles MX intake globally without server upkeep.',
      },
      {
        heading: 'Securing the webhook handoff',
        body: 'Never expose an unauthenticated inbound endpoint. Store a high-entropy random value in both Cloudflare Worker secrets and your server INBOUND_WEBHOOK_SECRET variable, and compare headers with a constant-time equality check.',
      },
      {
        heading: 'Handling catch-all aliases cleanly',
        body: 'With a catch-all routing rule enabled, any address under your custom subdomain—such as staging.q1@mail.example.com—flows straight into your active inbox without pre-creating individual accounts.',
      },
    ],
  },
  {
    id: 'mx-records-explained',
    category: 'Custom Domains',
    title: 'Understanding MX records, priority numbers, and DNS propagation',
    readTime: '5 min read',
    published: 'Updated 2026',
    summary:
      'Learn how mail servers locate the right destination for every domain and why new DNS changes sometimes take time to appear worldwide.',
    sections: [
      {
        heading: 'How priority numbers route incoming email',
        body: 'Lower MX priority numbers are tried first. If a primary server at priority 10 is temporarily unreachable, sending servers automatically fall back to backup records listed at priority 20 or 30.',
      },
      {
        heading: 'Subdomains keep primary mail untouched',
        body: 'If you already use Google Workspace or Microsoft 365 on your main domain, configure temporary routing on a separate subdomain like mail.yourdomain.com so existing business mail stays completely unaffected.',
      },
      {
        heading: 'Why DNS TTL affects verification speed',
        body: 'Recursive resolvers cache DNS records according to their Time To Live (TTL). Setting a lower TTL such as 300 seconds before making edits helps new MX and TXT records verify much faster.',
      },
    ],
  },
  {
    id: 'automating-email-tests-ci',
    category: 'Developer Guide',
    title: 'Best practices for testing transactional emails in CI/CD pipelines',
    readTime: '6 min read',
    published: 'Updated 2026',
    summary:
      'Catch broken verification links, malformed dark-mode HTML, and missing plain-text fallbacks before sending emails to real customers.',
    sections: [
      {
        heading: 'Always include a clean plain-text fallback',
        body: 'HTML-only emails trigger higher spam scores and degrade poorly in text-only clients and screen readers. Automated checks should assert that every transactional template ships both text and HTML parts.',
      },
      {
        heading: 'Test dark-mode contrast and link legibility',
        body: 'Dark-colored logos on transparent PNG backgrounds disappear on dark email surfaces. Preview every release with both light and dark modes enabled and verify that remote-image-blocked layouts still convey the core message.',
      },
      {
        heading: 'Isolate test runs with unique disposable addresses',
        body: 'Generating a distinct recipient address per test suite prevents parallel CI workers from reading stale verification codes meant for another build.',
      },
    ],
  },
  {
    id: 'server-sent-events-fast-mail',
    category: 'Developer Guide',
    title: 'Why Server-Sent Events beat long polling for real-time webmail',
    readTime: '5 min read',
    published: 'Updated 2026',
    summary:
      'Compare SSE, WebSockets, and manual page reloads for delivering instant inbox notifications over standard HTTP connections.',
    sections: [
      {
        heading: 'Simple one-way push over standard HTTPS',
        body: 'For an inbox viewer that mainly receives new message notifications from the server, Server-Sent Events provide lightweight, automatic reconnection over ordinary HTTP without WebSocket handshake overhead.',
      },
      {
        heading: 'Lower battery and network overhead',
        body: 'Instead of forcing users to click refresh repeatedly or sending redundant heavy requests from the browser, a single persistent stream stays quiet with tiny keep-alive pings until a message actually arrives.',
      },
      {
        heading: 'Seamless fallback for restrictive networks',
        body: 'Keeping a manual sync button alongside SSE ensures users behind corporate proxies can still pull newly arrived verification emails instantaneously.',
      },
    ],
  },
  {
    id: 'data-minimization-gdpr-privacy',
    category: 'Cryptography',
    title: 'Data minimization principles behind zero-registration email tools',
    readTime: '5 min read',
    published: 'Updated 2026',
    summary:
      'The safest personal data is data never collected. Explore how short retention windows and client-side encryption align with modern privacy standards.',
    sections: [
      {
        heading: 'Why collecting less lowers breach impact',
        body: 'Services that avoid mandatory sign-ups, phone verification, and permanent plaintext logs dramatically shrink what can ever be exposed in an incident or subpoena.',
      },
      {
        heading: 'Local-first preferences and transparent storage',
        body: 'Storing interface settings and custom domain records inside the user browser gives repeat visitors convenience without building centralized behavioral profiles.',
      },
      {
        heading: 'Clear retention and self-destruct controls',
        body: 'Explicit auto-shred windows (10 minutes, 1 hour, 24 hours, or manual) let every visitor match data lifetime to the sensitivity of the message they are receiving.',
      },
    ],
  },
  {
    id: 'email-deliverability-checklist',
    category: 'Custom Domains',
    title: 'Pre-launch email deliverability checklist for SaaS founders',
    readTime: '6 min read',
    published: 'Updated 2026',
    summary:
      'A concise verification list covering DNS authentication, unsubscribe headers, sender reputation, and mobile rendering before welcoming your first users.',
    sections: [
      {
        heading: 'Authenticate your sending domain completely',
        body: 'Confirm SPF, DKIM, and DMARC all pass inspection before running signup campaigns. Missing even one record increases the chance that password resets land in spam folders.',
      },
      {
        heading: 'Keep transactional and marketing streams separate',
        body: 'Send verification codes and invoices from a dedicated subdomain such as auth.yourdomain.com, separate from promotional newsletters, so marketing complaints never delay urgent login emails.',
      },
      {
        heading: 'Verify signup flow from real disposable domains',
        body: 'Test your onboarding journey end to end with a fresh address, checking delivery speed, OTP formatting, link validity, and mobile readability on both light and dark screens.',
      },
    ],
  },
  {
    id: 'mobile-email-hygiene-tips',
    category: 'Inbox Hygiene',
    title: 'Simple mobile habits to keep your personal email clutter-free',
    readTime: '4 min read',
    published: 'Updated 2026',
    summary:
      'Use QR code handoffs, instant notifications, and strict app-signup separation to keep spam off your phone lock screen.',
    sections: [
      {
        heading: 'Stop giving your real email to every app store trial',
        body: 'Testing a new mobile productivity app or QR-menu restaurant form rarely requires permanent inbox access. Using a temporary email keeps promotional follow-ups off your phone notifications.',
      },
      {
        heading: 'Scan QR codes instead of retyping addresses',
        body: 'When switching between a desktop browser and your phone, scanning the built-in QR code eliminates typos and puts the exact disposable address into your mobile mail composer in one tap.',
      },
      {
        heading: 'Audit connected accounts once a quarter',
        body: 'Periodically remove unused accounts and reset old recovery addresses so your digital footprint stays small, organized, and easy to protect.',
      },
    ],
  },
  ...ARTICLES_PART_A,
  ...ARTICLES_PART_B,
];

export const FAQ_ENTRIES: FaqEntry[] = [
  {
    question: 'What is a temporary encrypted email address?',
    answer:
      'A temporary encrypted email address is a disposable inbox you can use to receive verification codes, newsletters, or trial sign-ups without exposing your personal address. TempMailGen.in adds optional client-side AES-256-GCM encryption so saved messages stay locked behind your own passphrase.',
  },
  {
    question: 'How does client-side inbox encryption work?',
    answer:
      'When you enable Vault Lock, your browser uses the native Web Crypto API with PBKDF2 (250,000 SHA-256 iterations) to derive a 256-bit AES-GCM key from your passphrase. Encryption and decryption happen exclusively on your device, and your passphrase is never transmitted to any server.',
  },
  {
    question: 'Can I connect my own custom domain?',
    answer:
      'Yes. Open the Domains workspace to add your custom domain, review the MX, TXT, SPF, and DMARC records, run live DNS verification, and deploy the provided Cloudflare Email Worker snippet to route incoming messages directly to your private endpoint.',
  },
  {
    question: 'How fast do incoming emails arrive?',
    answer:
      'TempMailGen.in uses a persistent server-sent events connection backed by adaptive polling, delivering incoming emails and one-time verification codes to your browser within seconds of arrival.',
  },
  {
    question: 'Are HTML emails safe to open?',
    answer:
      'Every HTML message is sanitized with DOMPurify and rendered inside an isolated sandboxed iframe with scripts disabled and remote tracking images blocked by default until you explicitly allow them.',
  },
  {
    question: 'What happens when I lose my Vault Lock passphrase?',
    answer:
      'Because encryption keys are derived solely in your browser and never stored on a server, a forgotten passphrase cannot be recovered. You can reset Vault Lock at any time to start a fresh encrypted session, though previously locked backups will remain unreadable without the original passphrase.',
  },
  {
    question: 'Can I use TempMailGen.in for software testing and QA?',
    answer:
      'Yes. Developers and QA teams regularly use disposable addresses and custom domains to verify registration flows, password reset links, and transactional notifications without polluting real mailboxes.',
  },
  {
    question: 'Is TempMailGen.in compliant with acceptable use guidelines?',
    answer:
      'Yes. TempMailGen.in is built strictly for lawful privacy protection, spam reduction, and QA testing. Fraud, phishing, spam transmission, and abuse of third-party platforms are prohibited under our Terms of Service.',
  },
];

export const LEGAL_DOCUMENTS = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Effective January 1, 2026',
    sections: [
      {
        heading: '1. Data Minimization & Temporary Inboxes',
        body: 'TempMailGen.in is designed to collect as little personal data as possible. Public disposable email sessions do not require account registration, real names, phone numbers, or billing information. Temporary mailbox sessions expire automatically, and deleting an inbox clears its local session record immediately.',
      },
      {
        heading: '2. Client-Side Encryption (Vault Lock)',
        body: 'When you enable Vault Lock, encryption and decryption occur entirely inside your web browser using the Web Crypto API (AES-256-GCM with PBKDF2-SHA-256). Your passphrase is never sent to TempMailGen.in servers and cannot be recovered by our staff.',
      },
      {
        heading: '3. Local Browser Storage',
        body: 'Your browser stores interface preferences (such as light or dark theme), custom domain configurations you choose to save, and—if Vault Lock is enabled—encrypted message envelopes. You can erase this data at any time by clearing your site data or using the Shred Inbox action.',
      },
      {
        heading: '4. Cookies & Third-Party Advertising (Google AdSense)',
        body: 'To support free access to TempMailGen.in, this site may display advertising served by third-party vendors, including Google AdSense. Third-party vendors use cookies to serve ads based on your prior visits to this website or other websites. You may opt out of personalized advertising by visiting Google Ads Settings or www.aboutads.info.',
      },
      {
        heading: '5. Security & Inbound Delivery',
        body: 'All live connections between your browser and TempMailGen.in use encrypted HTTPS transport. Incoming HTML emails are sanitized and rendered inside a restricted sandbox iframe that blocks scripts and external tracking pixels by default.',
      },
      {
        heading: '6. Contact for Privacy Requests',
        body: 'If you have questions regarding this Privacy Policy, data retention, or opt-out preferences, please contact our team using the Contact page linked in the footer.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Effective January 1, 2026',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        body: 'By accessing or using TempMailGen.in, you agree to comply with these Terms of Service and all applicable local, national, and international laws.',
      },
      {
        heading: '2. Lawful & Acceptable Use',
        body: 'TempMailGen.in is provided strictly for personal privacy protection, newsletter management, and lawful software testing. You agree not to use disposable addresses for fraud, phishing, identity impersonation, unauthorized account creation, spam distribution, or any illegal activity.',
      },
      {
        heading: '3. Temporary Nature of Mailboxes',
        body: 'Disposable addresses are temporary by design and are not intended for permanent archival of banking, legal, medical, or primary recovery accounts. We recommend exporting critical test messages as encrypted backups and using a permanent provider for essential services.',
      },
      {
        heading: '4. Custom Domain Responsibility',
        body: 'When connecting a custom domain, you confirm that you own or have administrative authority to configure its DNS records and comply with applicable email authentication standards.',
      },
      {
        heading: '5. Limitation of Liability',
        body: 'TempMailGen.in is provided on an "as is" basis without warranties regarding uninterrupted availability or permanent retention of messages delivered through public mail relays.',
      },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    updated: 'Effective January 1, 2026',
    sections: [
      {
        heading: 'Essential Functional Preferences',
        body: 'We store lightweight local preferences—such as your selected light or dark theme and inbox auto-expiration interval—to keep the interface consistent across visits without requiring a login.',
      },
      {
        heading: 'Advertising & Measurement Cookies',
        body: 'When Google AdSense is enabled on the deployed site, Google and its partners may place cookies to measure ad performance, prevent fraudulent traffic, and deliver relevant advertisements in accordance with your regional consent choices.',
      },
      {
        heading: 'Managing Your Preferences',
        body: 'You can block or clear cookies at any time through your browser privacy settings. Disabling essential local storage may reset your theme selection and custom domain list.',
      },
    ],
  },
  about: {
    title: 'About TempMailGen.in',
    updated: 'Built for privacy-first organic web users',
    sections: [
      {
        heading: 'Our Mission',
        body: 'Most free temporary email websites overwhelm visitors with aggressive pop-ups, slow refreshes, and insecure plain-text HTML rendering. TempMailGen.in was built as a calm, fast, and transparent alternative that respects both reader focus and cryptographic hygiene.',
      },
      {
        heading: 'How Our Architecture Works',
        body: 'Public disposable addresses connect to live MX-verified mail relays via a server-sent events stream for fast delivery. Optional client-side Vault Lock uses standard Web Crypto primitives directly in the browser, while custom domain tools provide genuine live DNS checks and ready-to-deploy routing scripts.',
      },
      {
        heading: 'Editorial & Product Standards',
        body: 'We publish clear technical guides on inbox hygiene, browser cryptography, and DNS authentication to help individuals and QA engineers understand how email privacy actually works under the hood.',
      },
    ],
  },
};
