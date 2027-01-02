import type { FaqEntry } from './content';

export interface PlatformLanding {
  slug: string;
  name: string;
  title: string;
  description: string;
  keywords: string;
  intro: string;
  faqs: FaqEntry[];
}

const commonFaqs = (name: string): FaqEntry[] => [
  {
    question: `Can I use a temporary email for ${name}?`,
    answer: `You can try a TempMailGen.in address for a ${name} verification email, but ${name} may reject disposable domains or change its signup rules. This service is independent and is not affiliated with ${name}.`,
  },
  {
    question: 'How do I receive an OTP?',
    answer:
      'Copy the address shown in the inbox, use it where appropriate, and keep this page open. New messages appear in the live inbox, where detected verification codes can be copied.',
  },
  {
    question: 'Is this suitable for account recovery or sensitive accounts?',
    answer:
      'No. Disposable inboxes are temporary and may not be suitable for account recovery, financial services, or sensitive accounts. Use an address you control long term for accounts you need to keep.',
  },
];

export const PLATFORM_LANDINGS: PlatformLanding[] = [
  {
    slug: 'instagram',
    name: 'Instagram',
    title: 'Instagram Temp Mail for Verification Codes | TempMailGen.in',
    description:
      'Try a free temporary email for Instagram verification testing. Get a live inbox, copy detected OTP codes, and use a custom email name.',
    keywords: 'Instagram temp mail, temporary email for Instagram, Instagram OTP email, free disposable email for OTP India',
    intro:
      'Need a temporary inbox while testing an Instagram signup or email verification flow? Generate an address, keep this live inbox open, and check for incoming verification mail. Instagram may block disposable email domains, and TempMailGen.in is not affiliated with or endorsed by Instagram.',
    faqs: commonFaqs('Instagram'),
  },
  {
    slug: 'facebook',
    name: 'Facebook',
    title: 'Facebook Temp Mail for OTP Testing | TempMailGen.in',
    description:
      'Use a free disposable inbox to test Facebook email verification flows. Receive new messages live and copy detected OTP codes in one click.',
    keywords: 'Facebook temp mail, temporary email for Facebook, Facebook OTP testing, disposable email India',
    intro:
      'Use the live temporary inbox below when testing a Facebook email verification workflow. Incoming messages appear here and detected codes are easy to copy. Facebook may reject disposable addresses; this independent email tool is not affiliated with Facebook.',
    faqs: commonFaqs('Facebook'),
  },
  {
    slug: 'netflix',
    name: 'Netflix',
    title: 'Netflix Temp Mail for Email Testing | TempMailGen.in',
    description:
      'A free temporary email inbox for Netflix email-flow testing, with live message updates, one-click OTP copying, and custom usernames.',
    keywords: 'Netflix temp mail, temporary email for Netflix, Netflix verification email testing, disposable email',
    intro:
      'Check a temporary inbox for messages during Netflix email-flow testing. The inbox updates live and can surface verification codes for quick copying. Do not use a disposable address for an account you need to recover; Netflix may also restrict disposable domains.',
    faqs: commonFaqs('Netflix'),
  },
  {
    slug: 'discord',
    name: 'Discord',
    title: 'Discord Temp Mail for Verification Testing | TempMailGen.in',
    description:
      'Test Discord email verification with a free live disposable inbox, custom email names, and one-click copying for detected OTP codes.',
    keywords: 'Discord temp mail, temporary email for Discord, Discord verification OTP, free disposable email',
    intro:
      'For permitted Discord signup and QA testing, use the inbox below to check for verification messages as they arrive. Discord can block temporary email providers, and a disposable inbox is not appropriate for accounts that require reliable recovery.',
    faqs: commonFaqs('Discord'),
  },
  {
    slug: 'telegram',
    name: 'Telegram',
    title: 'Telegram Temp Mail for Email Verification | TempMailGen.in',
    description:
      'Try a free temporary email inbox for Telegram email verification testing. Messages update live with detected codes ready to copy.',
    keywords: 'Telegram temp mail, temporary email for Telegram, Telegram email OTP, disposable email testing',
    intro:
      'Use this temporary inbox to test Telegram-related email verification flows when an email address is requested. Telegram may use other verification methods or reject disposable email domains. TempMailGen.in is an independent service.',
    faqs: commonFaqs('Telegram'),
  },
  {
    slug: 'chatgpt',
    name: 'ChatGPT',
    title: 'ChatGPT Temp Mail for Signup Testing | TempMailGen.in',
    description:
      'A free temporary email inbox for ChatGPT signup-flow testing, with live delivery, custom usernames, and one-click copying of detected codes.',
    keywords: 'ChatGPT temp mail, temporary email for ChatGPT, ChatGPT signup email testing, disposable email',
    intro:
      'Use a temporary address for permitted ChatGPT signup-flow testing, then watch this inbox for incoming mail. OpenAI may reject disposable domains or require additional verification. This service is independent and not affiliated with OpenAI or ChatGPT.',
    faqs: commonFaqs('ChatGPT'),
  },
  {
    slug: 'twitter',
    name: 'Twitter / X',
    title: 'Twitter (X) Temp Mail for Verification Testing | TempMailGen.in',
    description:
      'Test Twitter / X email verification using a free live temporary inbox with custom email names and one-click OTP copying.',
    keywords: 'Twitter temp mail, X temporary email, Twitter OTP testing, disposable email for verification',
    intro:
      'Check the live inbox below while testing an email verification flow for Twitter / X. Service policies and accepted email domains can change; temporary addresses may be rejected and should not be used for important accounts.',
    faqs: commonFaqs('Twitter / X'),
  },
  {
    slug: 'amazon',
    name: 'Amazon',
    title: 'Amazon Temp Mail for Email Flow Testing | TempMailGen.in',
    description:
      'Use a free disposable email inbox for Amazon email-flow testing, with live message updates and easy copying of detected verification codes.',
    keywords: 'Amazon temp mail, temporary email for Amazon, Amazon verification email testing, disposable email India',
    intro:
      'Use the inbox below for appropriate Amazon email-flow testing and check incoming messages as they arrive. Amazon may block disposable email domains. For shopping accounts, orders, or account recovery, use an email address you control long term.',
    faqs: commonFaqs('Amazon'),
  },
];

export function getPlatformLanding(slug: string): PlatformLanding | null {
  return PLATFORM_LANDINGS.find((platform) => platform.slug === slug) || null;
}
