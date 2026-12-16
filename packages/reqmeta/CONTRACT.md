# Contract (draft v0.4.1)

Normative behaviour for reqmeta v0.1. MUST and SHOULD describe acceptance behaviour, not existing implementation. Items marked _deferred_ are out of v0.1 and listed in [ROADMAP.md](ROADMAP.md). Changes to this file are versioned amendments recorded in [docs/DECISIONS.md](../../docs/DECISIONS.md).

## 1. Inputs

- **Request.** A structural object (`RequestLike`) with an absolute HTTP(S) `url`, a `headers` reader with case-insensitive `get(name): string | null`, and an optional `method`. A native Web `Request` satisfies it. The library MUST NOT read the body, cookies or `Authorization`.
- **Header allowlist.** Only these headers are read: `user-agent`, `referer`, `accept-language`, `sec-ch-ua`, `sec-ch-ua-mobile`, `sec-ch-ua-platform`, `sec-fetch-mode`, `sec-fetch-dest`, `sec-fetch-site`, `sec-fetch-user`, `sec-purpose`, `purpose`. Adapters (§9) may read platform headers for context, never the core.
- **Context.** Everything in the context is supplied and trusted by the caller: resolved client `ip`, arrival `timestamp` (Unix ms), `tenant` namespace, `geo`, `network` (`asn`, `datacenter`) and `verifiedBot`. Forwarding or geolocation _headers_ MUST NOT be trusted by the core; only adapters read them, and only on the platform that guarantees them.
- **Timestamp.** If `context.timestamp` is absent, the engine reads `Date.now()` exactly once per call, at the start. A supplied timestamp MUST be a safe integer representable as a `Date`; otherwise the call fails with `INVALID_TIMESTAMP`. Visitor-ID windows use this arrival timestamp, never the time async work finishes.
- **Determinism.** Same request, context and configuration MUST yield the same output (apart from hook results). Inputs are never mutated and no state is shared across calls.

## 2. Extraction

- **URL.** Malformed, relative or non-HTTP(S) URLs fail with `INVALID_URL`; no URL is manufactured. Output never contains credentials, fragment or the full query string. Hostname is normalized by the native `URL`. `pathname` is included by default and can be disabled.
- **Method.** Known standard methods are upper-cased; extension methods keep their case. A missing method is unknown, not `GET`. A value that is not an RFC 9110 token (or longer than 32 characters) is omitted with `INVALID_METHOD`.
- **IP.** Accept bare IPv4/IPv6 literals from context only. Reject ports, zone IDs, CIDR, non-canonical IPv4 forms (leading zeros, short forms) and hostnames with `INVALID_IP`. Canonicalize IPv6 per RFC 5952 and collapse IPv4-mapped IPv6 to IPv4. The core does no forwarded-chain parsing. An absent IP is not an issue unless the visitor ID needs it.
- **Campaign.** UTM allowlist: `source`, `medium`, `campaign`, `term`, `content`, `id`. Native `URLSearchParams` decoding, first occurrence wins, empty values omitted.
- **Referrer.** Hostname of an absolute HTTP(S) `Referer` only. Non-HTTP(S) referrers (such as `android-app://`) are absent without an issue; unparseable values are absent with `INVALID_HEADER`. `internal` when it exactly equals the request hostname, otherwise `external` (no registrable-domain logic in v0.1). A missing or invalid referrer is not evidence of direct traffic.
- **Language.** Parse weighted `Accept-Language`; stable order for equal `q`; exclude `q=0` and `*` from the preferred language; skip malformed entries. No locale or nationality inference.
- **Limits.** Defaults (reviewed before v0.1 freeze): 4096 chars per header value, 8192 for the URL, 256 per campaign value, 32 language entries. Oversized values are omitted with `INPUT_TOO_LARGE`; an identity signal is never truncated and then hashed. An oversized URL cannot be omitted, so it is fatal with `INPUT_TOO_LARGE`. More than 32 language entries omits the whole header.
- **Headers** are trimmed; blank values count as absent. Non-string or control-character values, or a reader that throws, give `INVALID_HEADER`.
- **Context values.** An invalid `tenant` (empty, over 256 characters, control characters), `geo` field, `network` field or non-boolean `verifiedBot` is dropped with `INVALID_CONTEXT` (one issue per context key). Geo fields are validated individually: `country` ISO alpha-2 (upper-cased), `region` ISO 3166-2 whose prefix must match `country`, `city` up to 128 characters, `timezone` IANA-shaped up to 64 characters; coordinates and unknown fields are dropped silently.
- Every recoverable extraction issue names the offending input in `Issue.field` (§8).

## 3. Client and classification

- **Client.** A built-in parser recognizes common browsers, operating systems and device classes, with explicit ordering for Chromium variants, iOS browsers, Android and Safari. Unknown stays absent; there is no default of "desktop" or "human". Low-entropy Client Hints (`Sec-CH-UA`, `Sec-CH-UA-Mobile`, `Sec-CH-UA-Platform`) may refine results; high-entropy hints are never requested. Model-level device detection is out of scope for the built-in parser.
- **Classification** is independent fields plus evidence:
  - `agent`: `browser` | `bot` | `programmatic` | `unknown`
  - `botCategory` (only when `agent` is `bot`, and only when known): `search` | `ai-training` | `ai-assistant` | `preview` | `seo` | `monitoring` | `other`
  - `purpose`: `navigation` | `prefetch` | `preview` | `resource` | `unknown`
  - `signals`: the evidence list (see API.md for the enum).
- **Bot categories.**
  - `search`: search-engine crawlers (for example Googlebot, Bingbot, Applebot).
  - `ai-training`: AI crawlers that collect content without a user request, for model training or AI-search indexing (for example GPTBot, ClaudeBot, CCBot).
  - `ai-assistant`: fetches an AI product makes because a user asked it to (for example ChatGPT-User, Claude-User, Perplexity-User). Closer to a real visit than a crawl, but still not a browser.
  - `preview`: link unfurlers in messengers and social apps.
  - `seo`: SEO and backlink crawlers.
  - `monitoring`: uptime and synthetic checks.
  - `other`: a known bot outside these groups.
- **Agent list.** Known bot and programmatic agents live in one in-house data file. Every entry cites the vendor's public documentation; nothing is copied from AGPL or unreviewed sources.
- **Self-declared bots.** A user agent that declares itself a bot without being in the list (`(compatible; FooBot/1.0`, a leading `FooCrawler/2` product token, or a `+https://` contact URL) sets `agent: bot` with the `generic-bot-agent` signal and no `botCategory`.
- **Client Hints refinement.** A specific `Sec-CH-UA` brand (Edge, Opera, Brave, …) replaces a generic Chrome name; hints fill an absent OS or device; they never override anything else the user agent states.
- Patterns are written without nested or overlapping quantifiers so parsing stays linear in the header length.
- **Evidence sources:** known bot and programmatic user agents; self-declared bot user agents; trusted `verifiedBot`; `Sec-Purpose` / `Purpose` prefetch; Fetch Metadata (`Sec-Fetch-Mode`, `-Dest`, `-User`); `HEAD`; datacenter network (§3, below).
- **Precedence.** `verifiedBot` or a known bot agent sets `agent: bot`, overriding browser inference; `botCategory` comes from the matched agent entry and is omitted when only `verifiedBot` is known. A programmatic UA (curl, HTTP libraries) sets `programmatic`. A recognized browser sets `browser`. Otherwise `unknown`. Purpose: `preview` (preview bot category) before `prefetch`, then document `navigation`, then non-document `resource`, else `unknown`.
- **Datacenter network.** `context.network.datacenter` is used when present. Otherwise, if `context.network.asn` is present and the caller configured `network.isDatacenter(asn)`, that function decides. A `true` result adds the `datacenter-network` signal but does **not** change `agent`: VPNs and corporate proxies are human traffic from datacenter networks. If the function throws, the evidence is absent and the issue is `HOOK_FAILED` with capability `network`. The library ships no network list.
- `HEAD` alone is not a bot. Conflicting evidence is preserved in `signals`. The library never discards or counts requests.

## 4. Channel

- `channel` is one of `paid` | `email` | `social` | `search` | `ai` | `referral`, derived in this order:
  1. **Campaign.** A recognized `utm_medium` (trimmed, case-insensitive) decides: paid media values (such as `cpc`, `ppc`, `cpm`, `display`, or values starting with `paid`) → `paid`; email values (such as `email`, `newsletter`) → `email`; social values (such as `social`) → `social`. Unrecognized mediums fall through.
  2. **Referrer.** An external referrer hostname is matched against in-house lists, checked in this order: AI assistants → `ai`; webmail → `email`; social platforms → `social`; search engines → `search`; any other external hostname → `referral`. Matching is exact or on a dot boundary (`m.facebook.com` matches `facebook.com`); search-engine country domains (such as `google.co.uk`) are matched by an explicit rule, not a public-suffix list.
  3. Otherwise `channel` is absent. An internal referrer or no referrer and no recognized medium never produces a channel; the library does not invent "direct".
- The exact medium and domain lists are data files fixed by tests in milestone 3. Each list entry is sourced from public vendor or domain information.
- Many AI assistants and webmail clients send no referrer, so channel counts are a lower bound. Documentation says so.

## 5. Visitor ID

- Opt-in. Available standalone (`createVisitorId`) and through the engine.
- HMAC-SHA256 via Web Crypto; full 32-byte digest, base64url without padding (43 chars).
- Requires an application `namespace`; the optional `tenant` is combined structurally and cannot override it.
- Default signals: canonical IP and the non-blank user agent, trimmed exactly as the engine's header snapshot trims it (control characters give `INVALID_HEADER` and no signal). Optional: first preferred language. A missing configured signal yields no ID and `MISSING_VISITOR_SIGNAL`.
- **Rotation.** `daily` (default, UTC), `weekly` (Monday 00:00 UTC), `monthly` (1st, UTC), `{ intervalMs }` (positive safe integer, anchored to the Unix epoch) or `never` (null bounds). Windows are half-open `[start, end)`. Overflow is rejected.
- **Payload v1.** UTF-8 JSON array in fixed order: `["reqmeta:visitor",1,namespace,tenantOrNull,rotationTag,windowStartOrNull,windowEndOrNull,[[signal,value],...]]`, signals in fixed order, explicit nulls, JSON escaping (no delimiter concatenation). Byte-level test vectors are published before v0.1.
- **Key.** A static secret only in v0.1 (external key provider _deferred_). Strings are UTF-8 (no implicit base64). Empty secrets are rejected; at least 32 random bytes are recommended. The secret is copied at factory creation and imported as a non-extractable HMAC key. Changing the secret breaks ID continuity.
- The hook deadline (§6) does not apply to visitor-ID generation.
- **Tenant safety.** A supplied but invalid tenant yields no ID (`INVALID_CONTEXT`, field `tenant`) rather than falling back to the tenant-less space, which would merge tenants.
- **Golden vectors.** RFC 4231 HMAC vectors and golden payload v1 IDs (computed independently from hand-written payload JSON) are part of the test suite and published in the docs.
- An ID identifies a signal combination within a window, not a person.

## 6. Geo hook (async enrichment)

- v0.1 supports one optional hook, `geo`. Client and bot hooks and fallback chains are _deferred_. The library never ships a geo database; the consumer picks a source (platform geo, a local database or a web service).
- The hook receives only `{ ip }` plus an `AbortSignal`, never the raw request. It may return synchronously or asynchronously.
- The hook is not called when geo privacy is `none`, when trusted `context.geo` is valid, or when no valid IP is available. Trusted context geo always wins.
- `undefined` means "no result" and is not an issue. An empty or malformed result gives `INVALID_HOOK_RESULT`; a throw or rejection gives `HOOK_FAILED`. In both cases there is no hook geo.
- Hook output is whitelisted field by field and validated for type and length; unknown fields are dropped. A result with any invalid known field, or with no valid field, is discarded entirely.
- Context geo counts as valid when at least one field survives validation; entirely invalid context geo lets the hook run.
- **Deadline.** One optional overall `timeoutMs` plus an optional caller `AbortSignal`. When either fires, the shared signal aborts, the engine stops waiting and returns the data it has with `DEADLINE_EXCEEDED` or `ABORTED`. Late results and rejections are observed and ignored; timers and listeners are cleaned up. A synchronously blocking hook cannot be interrupted. No retries.

## 7. Privacy and output

- Defaults: visitor ID off; geo at `country` level; browser/OS versions off; timezone off; pathname, referrer hostname, campaign, channel and language on (each can be disabled).
- Output and issues MUST NEVER contain: raw IP, raw user agent, original headers, cookies, body, credentials, full query, fragment, exact coordinates, ASN or network data, secrets or raw exception text.
- Disabled features are not computed: no geo hook call when geo is `none`, no IP retained when neither geo nor visitor ID needs it.
- The privacy policy is applied to built-in output and again to hook output.
- Finer geo (`region`, `city`) is opt-in and needs a source that provides it. Combined with a timestamp and a visitor ID it raises re-identification risk; documentation says so.
- Privacy defaults do not make output anonymous or compliant with GDPR or ePrivacy; the consumer owns that assessment.

## 8. Results and errors

- `Result<T>` is discriminated by `ok`. Success carries data and zero or more issues.
- Fatal: `INVALID_URL`, `INVALID_TIMESTAMP` and an oversized URL (`INPUT_TOO_LARGE` with field `url`) → `ok: false`. When both URL and timestamp are invalid, both issues are reported, URL first. Everything else (bad IP, oversized header, hook failure, missing visitor signal) is recoverable and returns partial data with issues.
- Invalid configuration (empty secret, missing namespace, bad rotation, non-positive timeout, non-function callbacks, unknown privacy values) throws at factory time. Explicitly `undefined` options mean the default. Invalid per-call `analyze()` options (non-positive `timeoutMs`, a `signal` that is not an `AbortSignal`) reject the returned promise with a `TypeError` or `RangeError`.
- Issues carry a code and bounded identifiers only: `stage`, optional `capability` (`geo` | `network`) and optional `field` (one of `url`, `method`, `timestamp`, `ip`, `tenant`, `geo`, `network`, `verifiedBot`, `language` or an allowlisted header name). Never raw values or causes.
- Issue order is deterministic: extraction, then classification, then (in `analyze()` only) visitor ID, then enrichment. `inspect()`'s issues are therefore a prefix of `analyze()`'s issues for the same input.
- `inspect()` output equals `analyze()` output minus `visitorId` and hook geo.
- All output is plain JSON-serializable data; absent optional fields are omitted.

## 9. Adapters

Adapters are subpath exports that turn platform-supplied values into a `RequestContext`. They read only what the platform guarantees, perform no I/O, never throw on missing data (they omit the field) and leave validation to the engine. Each adapter is safe only on the platform it names; documentation says so.

- **`reqmeta/cloudflare`** — `fromCloudflare(request)`: `ip` from `CF-Connecting-IP`; `geo` from `request.cf` (`country`, `region` as `<country>-<regionCode>`, `city`, `timezone`); `network.asn` from `cf.asn`; `verifiedBot` only when Bot Management exposes it. Cloudflare's placeholder countries (`XX`, `T1`) are omitted.
- **`reqmeta/vercel`** — `fromVercel(request)`: `ip` from `x-real-ip`; `geo` from `x-vercel-ip-country`, `x-vercel-ip-country-region`, `x-vercel-ip-city` (URI-decoded) and `x-vercel-ip-timezone`. Vercel overwrites these headers, so they are trusted only on Vercel deployments.
- **`reqmeta/netlify`** — `fromNetlify(context)`: `ip` and `geo` (country code, subdivision code, city, timezone) from the Netlify function `context`.
- **`reqmeta/node`** — `fromNode(req, options?)` for `node:http` `IncomingMessage` (Express, Fastify's `request.raw`, Nest): returns `{ request, context }`. The request URL is built from an explicit `origin` option when given, otherwise from the `Host` header and the socket's TLS state. With the default `trustProxy: 0` the IP comes from the socket and forwarding headers are ignored; `trustProxy: n` trusts exactly `n` proxy hops: the client IP is the `n`-th address from the right of `X-Forwarded-For` plus the socket address (absent when the chain is shorter), and protocol and host come from the entry the outermost trusted proxy wrote in `X-Forwarded-Proto` and `X-Forwarded-Host`. Hosts must look like a hostname or bracketed IP with an optional port; otherwise the URL is empty and the engine fails with `INVALID_URL`. A request target never changes the host: absolute-form targets keep only path and query. No Node built-ins are imported.
- Bun, Deno and Hono already provide a Web `Request`; documentation gives one-line recipes for their IP lookup instead of adapters.
