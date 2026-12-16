---
title: Status and roadmap
description: What exists today and what is planned for reqmeta.
---

reqmeta has no released version. The repository currently holds the workspace, tooling and planning documents.

## Planned for v0.1

1. **Request parsing:** URL, allowlisted headers, trusted IP, UTM campaign, referrer and language, with bounded inputs.
2. **Classification:** basic browser, OS and device parsing; who sent the request and why, with the evidence behind it. Bots are grouped into categories, including AI crawlers versus fetches an AI assistant makes for a user.
3. **Channels:** paid, email, social, search, AI or referral, from `utm_medium` or the referrer.
4. **Visitor ID:** HMAC-SHA256 with rotation windows and published test vectors.
5. **Engine and privacy:** `createReqmeta()` with synchronous `inspect()` and async `analyze()`, an optional geo hook with a deadline, and a privacy policy.
6. **Adapters and docs:** Cloudflare, Vercel, Netlify and Node adapters, recipes for Bun, Deno and Hono, and a guide to choosing a geo source. This completes v0.1.0.
7. **Demo:** a link-shortener Worker that uses reqmeta.

## After v0.1

In-app browser detection, possibly ad click ID flags, client and bot hooks, more platform adapters, provider fallback chains and external key providers, when real use asks for them.
