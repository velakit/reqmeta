// Known bot and programmatic user agents (CONTRACT §3).
//
// In-house list. Bot tokens are the product tokens vendors publish in their own crawler
// documentation (sources noted per group); programmatic tokens are the default user agents of
// common HTTP clients. Nothing here is copied from third-party pattern lists.

import type { BotCategory } from './types.js';

export interface BotRule {
  readonly pattern: RegExp;
  readonly category: BotCategory;
}

/** Checked in order; the first match decides the category. */
export const BOT_RULES: readonly BotRule[] = [
  // AI fetches triggered by a user request.
  // OpenAI (platform.openai.com/docs/bots), Anthropic, Perplexity (docs.perplexity.ai), Mistral.
  {
    pattern: /\b(?:ChatGPT-User|Claude-User|Perplexity-User|MistralAI-User)\b/i,
    category: 'ai-assistant',
  },

  // AI crawlers without a user request: model training and AI-search indexing.
  // OpenAI, Anthropic, Common Crawl, Perplexity, ByteDance, Meta, Amazon, Cohere, Diffbot,
  // You.com, Allen Institute (AI2).
  {
    pattern:
      /\b(?:GPTBot|OAI-SearchBot|ClaudeBot|Claude-SearchBot|anthropic-ai|CCBot|PerplexityBot|Bytespider|meta-externalagent|Amazonbot|cohere-ai|cohere-training-data-crawler|Diffbot|YouBot|AI2Bot)\b/i,
    category: 'ai-training',
  },

  // Link previews (unfurlers). Meta (developers.facebook.com), X, Slack, Discord, Telegram,
  // WhatsApp, LinkedIn, Microsoft (Skype/Teams, Bing), Reddit, Snap, Mastodon, Bluesky,
  // Embedly, Iframely, VK.
  {
    pattern:
      /\b(?:facebookexternalhit|meta-externalfetcher|Twitterbot|Slackbot|Slack-ImgProxy|Discordbot|TelegramBot|WhatsApp|LinkedInBot|SkypeUriPreview|BingPreview|redditbot|Snap URL Preview Service|Mastodon|Cardyb|Embedly|Iframely|vkShare)\b/i,
    category: 'preview',
  },

  // Search engines. Google (developers.google.com/search/docs/crawling-indexing), Microsoft,
  // Apple, DuckDuckGo, Yandex, Baidu, Sogou, Naver, Seznam, Huawei, Coc Coc, Mojeek.
  {
    pattern:
      /\b(?:Googlebot(?:-Image|-News|-Video)?|Storebot-Google|Google-InspectionTool|bingbot|msnbot|Applebot|DuckDuckBot|YandexBot|YandexMobileBot|Baiduspider|Sogou web spider|Yeti|SeznamBot|PetalBot|coccocbot|MojeekBot)\b/i,
    category: 'search',
  },

  // SEO and backlink crawlers. Ahrefs, Semrush, Majestic, Moz, Screaming Frog, WebMeUp,
  // DataForSEO, Serpstat.
  {
    pattern:
      /\b(?:AhrefsBot|AhrefsSiteAudit|SemrushBot|SiteAuditBot|MJ12bot|DotBot|rogerbot|Screaming Frog SEO Spider|BLEXBot|DataForSeoBot|serpstatbot)\b/i,
    category: 'seo',
  },

  // Uptime and synthetic monitoring.
  {
    pattern:
      /\b(?:UptimeRobot|Pingdom\.com_bot[\w.]*|StatusCake|Site24x7|Better Uptime Bot|DatadogSynthetics|NewRelicPinger|Checkly|Uptime-Kuma|Freshping|HetrixTools|Chrome-Lighthouse)\b/i,
    category: 'monitoring',
  },

  // Known bots outside the groups above.
  {
    pattern:
      /\b(?:AdsBot-Google(?:-Mobile)?|Mediapartners-Google|GoogleOther|Feedfetcher-Google|Pinterestbot|archive\.org_bot|ia_archiver)\b/i,
    category: 'other',
  },
];

/** Default user agents of HTTP libraries, command-line tools and headless automation. */
export const PROGRAMMATIC_PATTERN =
  /^(?:curl|Wget|PycURL|libwww-perl|HTTPie|insomnia|Deno|Bun|Dart|RestSharp|Go-http-client|Java|axios|node-fetch|undici|node|got|Faraday v[\d.]+|Ruby|Typhoeus|http\.rb|Mechanize|reqwest)(?:[\s/(]|$)|\b(?:python-requests|Python-urllib|python-httpx|aiohttp|okhttp|Apache-HttpClient|Java-http-client|PostmanRuntime|GuzzleHttp|Scrapy|HeadlessChrome|PhantomJS)\b/i;

/** Self-declared bots not in the known list: "(compatible; FooBot/1.0", "FooCrawler/2", "+https://…". */
// Patterns are kept free of nested or overlapping quantifiers (no super-linear backtracking).
const COMPATIBLE_BOT_WORD = /(?:bot|crawler|spider)\b/i;
const CONTACT_URL = /\+https?:\/\//i;
const BOT_WORD = /bot|crawler|spider/i;

function isGenericBot(ua: string): boolean {
  if (CONTACT_URL.test(ua)) {
    return true;
  }

  // First "(compatible; …)" segment only.
  const compatible = ua.indexOf('(compatible;');

  if (compatible !== -1) {
    const end = ua.indexOf(')', compatible);
    const segment = ua.slice(compatible, end === -1 ? undefined : end);

    if (COMPATIBLE_BOT_WORD.test(segment)) {
      return true;
    }
  }

  // First product token, for example "FooCrawler/2.1".
  const slash = ua.indexOf('/');
  const product = slash > 0 ? ua.slice(0, slash) : '';

  return /^[\w.-]+$/.test(product) && BOT_WORD.test(product);
}

export type AgentMatch =
  | { readonly kind: 'bot'; readonly category: BotCategory }
  | { readonly kind: 'generic-bot' }
  | { readonly kind: 'programmatic' }
  | undefined;

export function matchAgent(ua: string): AgentMatch {
  if (ua === '') {
    return undefined;
  }

  for (const rule of BOT_RULES) {
    if (rule.pattern.test(ua)) {
      return { kind: 'bot', category: rule.category };
    }
  }

  if (PROGRAMMATIC_PATTERN.test(ua)) {
    return { kind: 'programmatic' };
  }

  if (isGenericBot(ua)) {
    return { kind: 'generic-bot' };
  }

  return undefined;
}
