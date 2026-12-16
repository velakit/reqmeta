---
title: Channels
description: 'Where traffic came from: paid, email, social, search, AI or referral.'
---

`channel` is one of `paid`, `email`, `social`, `search`, `ai` or `referral`.

1. **Campaign first.** A recognized `utm_medium` decides: paid values (`cpc`, `ppc`, `cpm`, `display`, anything starting with `paid`) → `paid`; `email`, `newsletter` → `email`; `social`, `social-media` → `social`. Other mediums fall through.
2. **Then the referrer.** An external referrer hostname is checked against built-in lists in this order: AI assistants (chatgpt.com, perplexity.ai, claude.ai, gemini.google.com, copilot.microsoft.com, …) → `ai`; webmail (mail.google.com, outlook.live.com, …) → `email`; social platforms → `social`; search engines (Google on any country domain, Bing, DuckDuckGo, …) → `search`; anything else → `referral`.
3. **Otherwise no channel.** An internal referrer, or no referrer and no recognized medium, leaves `channel` absent.

Matching is exact or on a dot boundary: `m.facebook.com` is social, `notfacebook.com` is a referral.

## Why there is no "direct"

Browsers, apps, AI assistants and webmail clients often strip the referrer. "No referrer" is missing evidence, not evidence of direct traffic, so reqmeta leaves the field absent. Label it yourself if your dashboard needs a bucket. For the same reason, `ai` and `email` counts are lower bounds.

Turn the field off with `privacy: { channel: false }`.
