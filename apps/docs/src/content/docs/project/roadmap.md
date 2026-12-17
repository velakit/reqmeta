---
title: Status and roadmap
description: What exists today and what is planned for reqmeta.
---

**v0.1.0 is released** as [`@velakit/reqmeta`](https://www.npmjs.com/package/@velakit/reqmeta) on npm.

## In v0.1

- **Request parsing:** URL, allowlisted headers, trusted IP canonicalization, UTM campaign, referrer and language, with bounded inputs.
- **Classification:** browser, OS and device; agent, bot category (including AI crawlers versus AI assistants) and purpose, with evidence.
- **Channels:** paid, email, social, search, AI or referral.
- **Visitor ID:** HMAC-SHA256 with UTC rotation windows and published test vectors.
- **Engine:** `createReqmeta()` with `inspect()` and `analyze()`, an optional geo hook under a deadline, and a privacy policy.
- **Adapters:** Cloudflare, Vercel, Netlify and Node.js, plus recipes for Bun, Deno and Hono.
- **Verified on:** Node.js 22+, Bun and Cloudflare Workers (workerd) in CI.

## Next

- A link-shortener demo Worker that uses reqmeta.

## Later

In-app browser detection (Instagram, Facebook, TikTok, LinkedIn webviews); possibly ad click ID presence flags; client and bot hooks; CloudFront, Fastly and Akamai adapters; Deno in CI; provider fallback chains; per-window keys that are deleted after use; benchmarks. Driven by real use.
