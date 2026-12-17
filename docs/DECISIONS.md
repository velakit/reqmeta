# Decisions

Amendments to the contract are recorded here with a version. "Agreed" means confirmed by the maintainer. A later decision that replaces an earlier one marks it "Superseded by".

## v0.4 (2026-12-16) — library-first alignment

| ID  | Decision                                                                                                                                                                                   | Status |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| 019 | reqmeta is the primary product; the link shortener is a demo consumer in `examples/` and the docs. Nothing shortener-specific in the core                                                  | Agreed |
| 020 | `classification.botCategory` when `agent` is `bot`: `search`, `ai-training`, `ai-assistant` (user-triggered AI fetch), `preview`, `seo`, `monitoring`, `other`                             | Agreed |
| 021 | Top-level `channel`: `paid`, `email`, `social`, `search`, `ai`, `referral`; `utm_medium` first, then referrer hostname; absent otherwise (never "direct")                                  | Agreed |
| 022 | Agent and channel lists are in-house data files citing public vendor documentation; nothing from AGPL or unreviewed sources                                                                | Agreed |
| 023 | No shipped geo database. Geo comes from trusted context or a consumer-supplied hook; docs list sources (platform geo, GeoLite2, DB-IP Lite, IPinfo Lite, web services). City is opt-in     | Agreed |
| 024 | v0.1 has the geo hook only; client and bot hooks deferred. Trusted context geo wins and skips the hook                                                                                     | Agreed |
| 025 | Datacenter evidence: `context.network.datacenter`, or consumer-supplied `network.isDatacenter(asn)`. No network list shipped                                                               | Agreed |
| 026 | The hook deadline covers hooks only, never visitor-ID HMAC                                                                                                                                 | Agreed |
| 027 | `Issue.field`: bounded identifier of the offending input (`url`, `ip`, an allowlisted header name, …). Header allowlist made explicit in the contract                                      | Agreed |
| 028 | v0.1 public exports: `createReqmeta`, `createVisitorId`, types and adapter subpaths. Pure helpers stay internal until requested                                                            | Agreed |
| 029 | No `runtime/` layer; HMAC and deadline code live in `app/`                                                                                                                                 | Agreed |
| 030 | v0.1 adapters: `reqmeta/cloudflare`, `reqmeta/vercel`, `reqmeta/netlify`, `reqmeta/node` (`trustProxy` hop count, default 0). Bun, Deno and Hono get docs recipes                          | Agreed |
| 031 | Naming: `createReqmeta`, `Reqmeta`, `ReqmetaConfig`, `RequestMeta`, `RequestLike`; methods `.inspect()` (sync) and `.analyze()` (async)                                                    | Agreed |
| 032 | Roadmap: 1 request parsing, 2 classification, 3 channels, 4 visitor ID, 5 engine, 6 adapters and docs → v0.1.0, 7 demo. In-app browsers on the roadmap; ad click flags under consideration | Agreed |

## v0.3 (2026-12-16) — alignment before implementation

| ID  | Decision                                                                                             | Status                    |
| --- | ---------------------------------------------------------------------------------------------------- | ------------------------- |
| 001 | Structural request input, native `Request` compatible                                                | Agreed                    |
| 002 | Sync built-in detection, async enrichment                                                            | Agreed                    |
| 003 | Zero runtime dependencies; advanced parsing via optional hooks                                       | Agreed                    |
| 004 | Result-based operational errors; config errors throw                                                 | Agreed                    |
| 005 | Basic in-house client/bot parsing, no device database                                                | Agreed                    |
| 006 | Standalone visitor ID plus engine integration                                                        | Agreed                    |
| 007 | Configurable rotation, daily UTC default                                                             | Agreed                    |
| 008 | Evidence-based classification with independent `agent` and `purpose`                                 | Agreed                    |
| 009 | Extraction and enrichment only; no storage, counting or sessions                                     | Agreed                    |
| 010 | Package name `reqmeta` (unscoped), MIT, public, `yarychh/reqmeta`                                    | Superseded by 040         |
| 011 | Bun workspace, Starlight on GitHub Pages, QueryKeep conventions                                      | Agreed                    |
| 012 | Slim v0.1: one hook per capability, one shared deadline, static secret only, on/off privacy switches | Superseded by 024 (hooks) |
| 013 | API: `createAnalytics().local()` / `.analyze()`; standalone `extract` and `enrich(Result)` dropped   | Superseded by 031 (names) |
| 014 | Naming: "visitor ID" (`createVisitorId`, `visitorId`), never "fingerprint"                           | Agreed                    |
| 015 | `network: { asn, datacenter }` trusted context; `datacenter-network` signal is evidence only         | Agreed                    |
| 016 | Missing timestamp → `Date.now()` read once per call                                                  | Agreed                    |
| 017 | HMAC-SHA256, JSON-array payload v1, base64url 43 chars, namespace + tenant scoping                   | Agreed                    |
| 018 | ESM only, `tsc` build, Bun test, Node 22+                                                            | Agreed                    |

## v0.4.1 (2026-12-16) — amendments found while implementing

"Proposed" items were decided during implementation under the maintainer's go-ahead and await review.

| ID  | Decision                                                                                                              | Status   |
| --- | --------------------------------------------------------------------------------------------------------------------- | -------- |
| 033 | New issue codes `INVALID_METHOD` (non-token method) and `INVALID_CONTEXT` (invalid tenant, geo, network, verifiedBot) | Proposed |
| 034 | An oversized URL is fatal with `INPUT_TOO_LARGE` (field `url`); unlike optional values it cannot be omitted           | Proposed |
| 035 | `IssueField` gains `verifiedBot` and `language` (the latter for a missing visitor-ID language signal)                 | Proposed |
| 037 | `generic-bot-agent` signal for self-declared bots missing from the list: `agent: bot`, no `botCategory`               | Proposed |
| 038 | A supplied but invalid tenant yields no visitor ID instead of the tenant-less ID                                      | Proposed |
| 039 | Invalid per-call `analyze()` options reject the promise (programmer error), unlike data problems, which become issues | Proposed |
| 036 | Non-HTTP(S) referrers are absent without an issue; only unparseable values give `INVALID_HEADER`                      | Proposed |

## Publishing (2026-12-17)

| ID  | Decision                                                                                                                                                                                                                                            | Status |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 040 | Published as `@velakit/reqmeta` under the `velakit` npm and GitHub organizations; npm rejected unscoped `reqmeta` as too similar to `remeda`. The library, its API names and the visitor-ID payload tag (`reqmeta:visitor`) keep the name `reqmeta` | Agreed |

## Deferred (not rejected)

Client and bot hooks, provider fallback chains, per-provider timeouts, external key provider, sanitizer callbacks, in-app browser detection, ad click ID flags, CloudFront/Fastly/Akamai adapters, Deno CI, benchmarks. Revisit when a real consumer needs them.

## Open before v0.1 freeze

- Review the proposed implementation amendments (033–039).
- Confirm input limits (CONTRACT §2); implemented as drafted.
- Review the agent list (`src/domain/agents.ts`) and channel lists (`src/domain/channels.ts`) against current vendor documentation.
- Golden visitor-ID vectors are published (docs → Visitor ID); confirm before freezing payload v1.
- Whether `region` and `city` geo levels need validation beyond format and length.

## Rationale notes

- **Datacenter evidence does not flip `agent`.** Email security scanners (Microsoft Defender Safe Links, Proofpoint, Mimecast, Barracuda) fetch links from datacenter networks, often with real browser user agents. Corporate proxies and VPNs do too, with humans behind them. The library reports the evidence; the consumer, which also sees click timing, decides.
- **`ai-training` includes AI-search indexers** (for example OAI-SearchBot, PerplexityBot): like training crawlers, they fetch without a user request. `ai-assistant` is reserved for fetches a user triggered.
- **No "direct" channel.** Many browsers, AI assistants and webmail clients strip the referrer, so "no referrer" is not evidence of direct traffic. Consumers may label an absent channel themselves.
- **Cloudflare `verifiedBot`** requires an Enterprise plan with Bot Management, so classification must be good without it.
