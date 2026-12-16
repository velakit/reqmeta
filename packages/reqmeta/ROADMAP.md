# Roadmap

reqmeta is the product; the link shortener is a demo consumer. Each milestone ships with contract tests, updated docs and its own reviewable commits. Work starts only on the maintainer's instruction.

## 0. Foundation — done

Bun workspace, Starlight docs app, ESLint, Prettier, Lefthook, TypeScript, Bun tests; CI, Pages and publish workflow definitions; empty package that builds, packs and smoke-loads in Node and Bun.

## 1. Request parsing — done

Structural request and trusted context; timestamp handling; header allowlist and limits; URL, method, IP canonicalization, campaign, referrer, language; `Issue.field`.

_Acceptance:_ native `Request` and custom header readers work; body, cookies and `Authorization` never read; only allowlisted headers read; malformed URLs fatal; bad optional fields give partial results naming the field; IPv4, IPv6 and mapped forms canonical; forwarding headers ignored.

## 2. Client and agent classification — done

Built-in browser/OS/device parsing; in-house agent list with bot categories (`search`, `ai-training`, `ai-assistant`, `preview`, `seo`, `monitoring`, `other`) and programmatic agents; Fetch Metadata and prefetch; `HEAD`; trusted verified-bot; datacenter evidence via context or `network.isDatacenter`.

_Acceptance:_ fixtures from vendor-published user agents for every category, AI crawlers distinguished from user-triggered AI fetches; missing and contradictory headers; no default desktop or human label; `HEAD` alone not a bot; datacenter evidence recorded without changing `agent`; a throwing `isDatacenter` degrades to no evidence with an issue.

## 3. Referrer channels — done

Channel data files (mediums, AI assistants, webmail, social, search) and rules: `utm_medium` first, then referrer hostname.

_Acceptance:_ each channel from medium and from referrer; precedence (AI before search, webmail before search); dot-boundary matching without false suffix matches; search country domains; internal or missing referrer gives no channel; privacy switch.

## 4. Visitor ID — done

`createVisitorId`: canonical payload v1, HMAC-SHA256, rotation windows, namespace and tenant scoping, static secret.

_Acceptance:_ RFC 4231 HMAC vectors pass; published golden payload bytes and IDs; exact UTC boundaries; missing signal gives no ID; no raw identity material in output.

## 5. Engine, geo hook and privacy — done

`createReqmeta` with `inspect()` and `analyze()`; geo hook with deadline and abort; privacy policy; result merging.

_Acceptance:_ `inspect()` is a consistent subset of `analyze()` and its issues are a prefix; hook failures and timeouts degrade to no hook geo; trusted context geo skips the hook; disabled geo makes zero hook calls; the deadline never cuts visitor-ID generation; no raw data in output; config errors thrown early.

## 6. Adapters and docs → v0.1.0 — done

`reqmeta/cloudflare`, `reqmeta/vercel`, `reqmeta/netlify`, `reqmeta/node`; Bun, Deno and Hono recipes; Workers runtime smoke test in CI; Starlight docs complete (concepts, geo-source guide, counting recipe, adapter guides, reference).

_Acceptance:_ adapter fixtures follow each platform's documented shapes; missing platform data omits fields without throwing; Node adapter ignores forwarding headers unless `trustProxy` is set and then trusts exactly that many hops. Release v0.1.0 only with approval.

## 7. Demo

Link-shortener Cloudflare Worker in `examples/` using reqmeta, with the email-scanner timing recipe documented. Deploying it needs approval.

## Later

In-app browser detection (Instagram, Facebook, TikTok, LinkedIn webviews); ad click ID presence flags (`gclid`, `fbclid`, `msclkid`, `ttclid`), under consideration; client and bot hooks; CloudFront/Lambda, Fastly and Akamai adapters; Deno in CI; provider fallback chains; external key provider (per-window random keys); sanitizer callbacks; flat output helper and JSON Schema; benchmarks and performance baselines; registrable-domain referrer logic.

## Out of scope

Storage, queues, sessions, deduplication, dashboards, response analytics, cross-device tracking, browser SDK, hosted services, shipped geo or network databases.
