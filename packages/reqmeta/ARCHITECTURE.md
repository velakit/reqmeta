# Architecture

## Boundary

**In:** a structural HTTP request plus context the caller trusts. **Out:** privacy-filtered analytics data and structured issues.

Request-only analysis cannot see screen size, engagement, sessions, cross-device identity, response status or latency. The consumer owns tenant IDs, event and link IDs, storage, deduplication, counting and redirect timing.

## Flow

```mermaid
flowchart TD
  R[Request + trusted context] --> X[Extract: URL, headers, IP, campaign, referrer, language]
  X --> C[Built-in client parse + classify]
  C --> L["local(): privacy-filtered AnalyticsData"]
  L --> A["analyze()"]
  A --> V[Visitor ID: Web Crypto HMAC]
  A --> H[Hooks: geo / client / bot, concurrent, shared deadline]
  V --> M[Merge, re-classify, re-apply privacy]
  H --> M
  M --> O[Result of AnalyticsData]
```

`local()` and `analyze()` share one extraction step. Extraction copies only allowlisted header values into an internal snapshot; nothing downstream holds the live request. The snapshot may contain raw IP and user agent, so it is never returned or exposed.

## Modules

- `domain/` — pure, synchronous, deterministic: `url`, `campaign`, `referrer`, `language`, `ip`, `client`, `classify`, `rotation`, `visitor-payload`, `privacy`, `types`. No async, no Web Crypto, no imports outside `domain/`.
- `app/` — `analytics.ts` (factory, `local`, `analyze`), `hooks.ts` (concurrent execution, deadline, validation), `visitor-id.ts` (standalone generator).
- `runtime/` — thin wrappers over Web Crypto HMAC and abort/timer mechanics, so tests can control them.
- `adapters/cloudflare.ts` — milestone 5, published as `reqmeta/cloudflare`. Pure conversion from `request.cf` into `RequestContext`; no auto-detection.
- `index.ts` — intentional exports only. Consumers never deep-import.

Create modules as needed rather than up front. No persistence ports, event bus, plugin engine or provider dependency graph.

## Runtime rules

Standard Web APIs only. No import-time work, env reads, filesystem, network or Node built-ins. Declarations are type-checked without Node types (`tsconfig.dom.json`). The packed tarball is smoke-tested in Node and Bun now, Cloudflare Workers from milestone 5.
