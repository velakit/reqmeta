// Channel data (CONTRACT §4). In-house lists of well-known public hostnames and common
// utm_medium conventions. Domains match exactly or on a dot boundary.

export const PAID_MEDIUMS: ReadonlySet<string> = new Set([
  'cpc',
  'ppc',
  'cpm',
  'cpv',
  'cpa',
  'display',
  'banner',
  'retargeting',
]);

/** Values starting with this prefix (paid, paidsearch, paid-social, paid_social) are paid. */
export const PAID_MEDIUM_PREFIX = 'paid';

export const EMAIL_MEDIUMS: ReadonlySet<string> = new Set([
  'email',
  'e-mail',
  'e_mail',
  'mail',
  'newsletter',
]);

export const SOCIAL_MEDIUMS: ReadonlySet<string> = new Set([
  'social',
  'social-media',
  'social_media',
  'socialmedia',
  'social-network',
  'social_network',
  'organic-social',
  'organic_social',
]);

export const AI_DOMAINS: readonly string[] = [
  'chatgpt.com',
  'chat.openai.com',
  'perplexity.ai',
  'claude.ai',
  'gemini.google.com',
  'bard.google.com',
  'copilot.microsoft.com',
  'chat.mistral.ai',
  'chat.deepseek.com',
  'grok.com',
  'meta.ai',
  'you.com',
  'poe.com',
  'phind.com',
];

export const WEBMAIL_DOMAINS: readonly string[] = [
  'mail.google.com',
  'outlook.live.com',
  'outlook.office.com',
  'outlook.office365.com',
  'mail.yahoo.com',
  'mail.proton.me',
  'mail.aol.com',
  'mail.yandex.ru',
  'mail.yandex.com',
  'mail.zoho.com',
  'app.fastmail.com',
  'mail.gmx.net',
  'navigator.gmx.net',
  'web.de',
];

export const SOCIAL_DOMAINS: readonly string[] = [
  'facebook.com',
  'fb.com',
  'instagram.com',
  'threads.net',
  'threads.com',
  'x.com',
  'twitter.com',
  't.co',
  'linkedin.com',
  'lnkd.in',
  'reddit.com',
  'pinterest.com',
  'tiktok.com',
  'youtube.com',
  'youtu.be',
  'bsky.app',
  'mastodon.social',
  'tumblr.com',
  'vk.com',
  'ok.ru',
  'snapchat.com',
  't.me',
  'telegram.org',
  'discord.com',
  'whatsapp.com',
  'quora.com',
  'news.ycombinator.com',
  'weibo.com',
];

export const SEARCH_DOMAINS: readonly string[] = [
  'bing.com',
  'duckduckgo.com',
  'search.yahoo.com',
  'yahoo.co.jp',
  'yandex.ru',
  'yandex.com',
  'ya.ru',
  'baidu.com',
  'ecosia.org',
  'search.brave.com',
  'startpage.com',
  'qwant.com',
  'naver.com',
  'seznam.cz',
  'sogou.com',
  'kagi.com',
  'search.aol.com',
  'ask.com',
];

/** Google search on any country domain: google.com, google.de, google.co.uk, google.com.au. */
export const GOOGLE_SEARCH = /^(?:www\.)?google\.(?:[a-z]{2,3}|com?\.[a-z]{2})$/;
