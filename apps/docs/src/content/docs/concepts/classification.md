---
title: Classification
description: Who sent the request, why, and the evidence behind it.
---

```ts
interface Classification {
  agent: 'browser' | 'bot' | 'programmatic' | 'unknown';
  botCategory?:
    'search' | 'ai-training' | 'ai-assistant' | 'preview' | 'seo' | 'monitoring' | 'other';
  purpose: 'navigation' | 'prefetch' | 'preview' | 'resource' | 'unknown';
  signals: readonly ClassificationSignal[];
}
```

reqmeta reports evidence; it never drops, filters or counts a request. Every input is attacker-controlled, so classification must not be used for authentication, authorization or rate limiting.

## Agent

1. Trusted `verifiedBot: true` or a known bot user agent → `bot`.
2. A known HTTP library, CLI or headless browser (curl, python-requests, Go, okhttp, HeadlessChrome, …) → `programmatic`.
3. A self-declared bot that is not in the list (`(compatible; FooBot/1.0`, `FooCrawler/2`, a `+https://` contact URL) → `bot` without a category.
4. A recognized browser → `browser`.
5. Otherwise `unknown`. There is no default "human".

## Bot categories

| Category       | Meaning                                                                  | Examples                                               |
| -------------- | ------------------------------------------------------------------------ | ------------------------------------------------------ |
| `search`       | Search-engine crawlers                                                   | Googlebot, Bingbot, Applebot, DuckDuckBot              |
| `ai-training`  | AI crawlers without a user request: model training or AI-search indexing | GPTBot, OAI-SearchBot, ClaudeBot, CCBot, PerplexityBot |
| `ai-assistant` | A fetch an AI product makes because a user asked it to                   | ChatGPT-User, Claude-User, Perplexity-User             |
| `preview`      | Link unfurlers in messengers and social apps                             | Slackbot, Discordbot, facebookexternalhit, WhatsApp    |
| `seo`          | SEO and backlink crawlers                                                | AhrefsBot, SemrushBot, MJ12bot                         |
| `monitoring`   | Uptime and synthetic checks                                              | UptimeRobot, Pingdom, Checkly                          |
| `other`        | Known bots outside these groups                                          | AdsBot-Google, Pinterestbot                            |

`ai-assistant` traffic is closer to a real visit than a crawl: a person asked for that page. Many dashboards count it separately from both humans and crawlers.

## Purpose

1. A `preview` bot → `preview`.
2. `Sec-Purpose: prefetch` or `Purpose: prefetch` → `prefetch` (includes speculation-rules prerendering).
3. `Sec-Fetch-Mode: navigate` with a document or frame destination → `navigation`.
4. Another `Sec-Fetch-Dest` (image, script, fetch, …) → `resource`.
5. Otherwise `unknown`.

## Signals

`document-navigation`, `user-activated-navigation`, `non-document-destination`, `head-request`, `sec-purpose-prefetch`, `purpose-prefetch`, `known-bot-agent`, `generic-bot-agent`, `known-programmatic-agent`, `trusted-verified-bot`, `datacenter-network`.

Contradictory evidence is kept. A `HEAD` request alone is not a bot.

## Datacenter networks

Email security scanners (Microsoft Defender Safe Links, Proofpoint, Mimecast) open links from datacenter networks, often with real browser user agents. VPN and corporate-proxy users browse from the same networks, so `datacenter-network` is a signal and never changes `agent`.

The library ships no network list. Supply the evidence directly or through a function:

```ts
const DATACENTER_ASNS = new Set<number>([/* your list */]);

const meta = createReqmeta({
  network: { isDatacenter: (asn) => DATACENTER_ASNS.has(asn) },
});

meta.inspect(request, { network: { asn: 64500 } }); // or { network: { datacenter: true } }
```

Only Cloudflare provides the ASN through an adapter. Elsewhere, supply it yourself. If `isDatacenter` throws, the evidence is absent and the issue is `HOOK_FAILED` with capability `network`. See [Counting clicks](/guides/counting/) for combining the signal with click timing.

## Client

The built-in parser recognizes common browsers (Chrome, Edge, Firefox, Safari, Opera, Samsung Internet, Android WebView, iOS wrappers), operating systems and device classes. Low-entropy Client Hints refine a generic Chrome name (Edge, Brave, Opera) and fill a missing OS or device. Versions are only output when `privacy.versions` is on. Device models are out of scope.
