# Roadmap

Each milestone ships with contract tests, updated docs and its own reviewable commits. Work starts only on the maintainer's instruction.

## 0. Foundation — done

Bun workspace, Starlight docs app, ESLint, Prettier, Lefthook, TypeScript, Bun tests; CI, Pages and publish workflow definitions; empty package that builds, packs and smoke-loads in Node and Bun.

## 1. Request parsing

Structural request and trusted context; timestamp handling; header allowlist and limits; URL, method, IP canonicalization, campaign, referrer, language.

_Acceptance:_ native `Request` and custom header readers work; body, cookies and `Authorization` never read; malformed URLs fatal; bad optional fields give partial results; IPv4, IPv6 and mapped forms canonical; forwarding headers ignored.

## 2. Client and classification

Built-in browser/OS/device parsing; known crawler, preview and programmatic agents; Fetch Metadata and prefetch; `HEAD`; trusted verified-bot and datacenter-network evidence.

_Acceptance:_ fixture coverage for common clients, missing and contradictory headers; no default desktop or human label; `HEAD` alone not a bot; datacenter evidence recorded without changing `agent`.

## 3. Visitor ID

`createVisitorId`: canonical payload v1, HMAC-SHA256, rotation windows, namespace and tenant scoping, static secret.

_Acceptance:_ RFC 4231 HMAC vectors pass; published golden payload bytes and IDs; exact UTC boundaries; missing signal gives no ID; no raw identity material in output.

## 4. Engine and privacy → v0.1.0

`createAnalytics` with `local()` and `analyze()`; single geo/client/bot hooks with shared deadline and abort; privacy policy; result merging.

_Acceptance:_ `local()` is a consistent subset of `analyze()`; hook failures and timeouts degrade to built-in results; disabled geo makes zero hook calls; no raw data in output; config errors thrown early. Release v0.1.0 only with approval.

## 5. Cloudflare adapter and first consumer

`reqmeta/cloudflare` adapter; link-shortener example; Workers runtime smoke test in CI; Starlight guides.

## Later

Provider fallback chains; external key provider (per-window random keys); sanitizer callbacks; Vercel adapter and framework recipes; Deno in CI; benchmarks and performance baselines; optional `isbot`/`bowser` hook recipes; registrable-domain referrer logic; proxy-chain resolution.

## Out of scope

Storage, queues, sessions, deduplication, dashboards, response analytics, cross-device tracking, browser SDK, hosted services.
