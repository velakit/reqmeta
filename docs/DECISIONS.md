# Decisions

Amendments to the contract are recorded here with a version. "Agreed" means confirmed by the maintainer.

## v0.3 (2026-12-16) — alignment before implementation

| ID  | Decision                                                                                             | Status |
| --- | ---------------------------------------------------------------------------------------------------- | ------ |
| 001 | Structural request input, native `Request` compatible                                                | Agreed |
| 002 | Sync built-in detection, async enrichment                                                            | Agreed |
| 003 | Zero runtime dependencies; advanced parsing via optional hooks                                       | Agreed |
| 004 | Result-based operational errors; config errors throw                                                 | Agreed |
| 005 | Basic in-house client/bot parsing, no device database                                                | Agreed |
| 006 | Standalone visitor ID plus engine integration                                                        | Agreed |
| 007 | Configurable rotation, daily UTC default                                                             | Agreed |
| 008 | Evidence-based classification with independent `agent` and `purpose`                                 | Agreed |
| 009 | Extraction and enrichment only; no storage, counting or sessions                                     | Agreed |
| 010 | Package name `reqmeta` (unscoped), MIT, public, `yarychh/reqmeta`                                    | Agreed |
| 011 | Bun workspace, Starlight on GitHub Pages, QueryKeep conventions                                      | Agreed |
| 012 | Slim v0.1: one hook per capability, one shared deadline, static secret only, on/off privacy switches | Agreed |
| 013 | API: `createAnalytics().local()` / `.analyze()`; standalone `extract` and `enrich(Result)` dropped   | Agreed |
| 014 | Naming: "visitor ID" (`createVisitorId`, `visitorId`), never "fingerprint"                           | Agreed |
| 015 | `network: { asn, datacenter }` trusted context; `datacenter-network` signal is evidence only         | Agreed |
| 016 | Missing timestamp → `Date.now()` read once per call                                                  | Agreed |
| 017 | HMAC-SHA256, JSON-array payload v1, base64url 43 chars, namespace + tenant scoping                   | Agreed |
| 018 | ESM only, `tsc` build, Bun test, Node 22+                                                            | Agreed |

## Deferred (not rejected)

Provider fallback chains, per-provider timeouts, external key provider, sanitizer callbacks, Vercel adapter, Deno CI, benchmarks. Revisit when a real consumer needs them.

## Open before v0.1 freeze

- Exact input limits (CONTRACT §2).
- Final list of known crawler, preview and programmatic agents, and its licence-clean source.
- Whether `region` and `city` geo levels need extra validation beyond length and type.
- Golden byte vectors for visitor payload v1.

## Rationale notes

- **Datacenter evidence does not flip `agent`.** Email security scanners (Microsoft Defender Safe Links, Proofpoint, Mimecast, Barracuda) fetch links from datacenter networks, often with real browser user agents. Corporate proxies and VPNs do too, with humans behind them. The library reports the evidence; the consumer, which also sees click timing, decides.
- **Cloudflare `verifiedBot`** requires an Enterprise plan with Bot Management, so classification must be good without it.
