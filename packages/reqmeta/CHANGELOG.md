# Changelog

## 0.1.0 (unreleased)

First release.

- `createReqmeta()` with synchronous `inspect()` and async `analyze()`.
- Request parsing: absolute HTTP(S) URL, method, a fixed header allowlist with size limits, trusted IP canonicalization (RFC 5952), UTM campaign, referrer hostname, `Accept-Language`.
- Built-in browser, OS and device parsing with low-entropy Client Hints refinement.
- Evidence-based classification: `agent`, `botCategory` (search, ai-training, ai-assistant, preview, seo, monitoring, other), `purpose` and `signals`, including Fetch Metadata, prefetch, `HEAD`, verified bots and datacenter networks.
- Traffic `channel`: paid, email, social, search, AI or referral.
- Opt-in visitor ID: HMAC-SHA256 over payload v1, UTC rotation windows, namespace and tenant scoping; standalone `createVisitorId()`.
- Optional geo hook under a deadline (`timeoutMs`, `AbortSignal`).
- Privacy policy with country-level geo and versions off by default.
- Adapters: `@velakit/reqmeta/cloudflare`, `@velakit/reqmeta/vercel`, `@velakit/reqmeta/netlify`, `@velakit/reqmeta/node`.
- Zero runtime dependencies; tested on Node.js 22+, Bun and Cloudflare Workers.
