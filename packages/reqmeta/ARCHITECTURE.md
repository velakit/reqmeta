# Architecture

## Boundary

**In:** a structural HTTP request plus context the caller trusts. **Out:** privacy-filtered request metadata and structured issues.

Request-only analysis cannot see screen size, engagement, sessions, cross-device identity, response status or latency. The consumer owns tenant IDs, event IDs, storage, deduplication, counting and any timing-based filtering.

reqmeta is the product. The link shortener in `examples/` is a demo consumer; nothing specific to it belongs in the core.

## Flow

```mermaid
flowchart TD
  P[Platform request] --> AD["Adapter (optional): fromCloudflare / fromVercel / fromNetlify / fromNode"]
  AD --> R[RequestLike + trusted RequestContext]
  P --> R
  R --> X[Extract: URL, allowlisted headers, IP, campaign, referrer, language]
  X --> C[Client parse + classify + channel]
  C --> I["inspect(): privacy-filtered RequestMeta"]
  I --> A["analyze()"]
  A --> V[Visitor ID: Web Crypto HMAC]
  A --> G[Geo hook, under deadline]
  V --> M[Merge, re-apply privacy]
  G --> M
  M --> O[Result of RequestMeta]
```

`inspect()` and `analyze()` share one extraction step. Extraction copies only allowlisted header values into an internal snapshot; nothing downstream holds the live request. The snapshot may contain raw IP and user agent, so it is never returned or exposed.

## Modules

- `domain/` — pure, synchronous, deterministic: `url`, `headers`, `ip`, `campaign`, `referrer`, `language`, `client`, `agents` (data), `classify`, `channels` (data), `channel`, `rotation`, `visitor-payload`, `privacy`, `types`. No async, no Web Crypto, no imports outside `domain/`.
- `app/` — `reqmeta.ts` (factory, `inspect`, `analyze`), `geo-hook.ts` (call, validation), `deadline.ts` (timeout + abort signal composition and cleanup), `hmac.ts` (Web Crypto key import and signing), `visitor-id.ts` (standalone generator).
- `adapters/` — `cloudflare.ts`, `vercel.ts`, `netlify.ts`, `node.ts`; each published as `reqmeta/<name>`. Pure conversion into `RequestContext` (and, for Node, `RequestLike`). Adapters may import types from `domain/`, nothing else.
- `index.ts` — intentional exports only. Consumers never deep-import.

Create modules as needed rather than up front. No persistence ports, event bus, plugin engine or provider dependency graph.

## Runtime rules

Standard Web APIs only. No import-time work, env reads, filesystem, network or Node built-ins (the Node adapter reads `IncomingMessage` properties structurally). Declarations are type-checked without Node types (`tsconfig.dom.json`). The built package is smoke-tested in Node, Bun and Cloudflare Workers (workerd via Miniflare).
