# Contract (draft v0.3)

Normative behaviour for reqmeta v0.1. MUST and SHOULD describe acceptance behaviour, not existing implementation. Items marked _deferred_ are out of v0.1 and listed in [ROADMAP.md](ROADMAP.md). Changes to this file are versioned amendments recorded in [docs/DECISIONS.md](../../docs/DECISIONS.md).

## 1. Inputs

- **Request.** A structural object with an absolute HTTP(S) `url`, a `headers` reader with case-insensitive `get(name): string | null`, and an optional `method`. A native Web `Request` satisfies it. The library MUST NOT read the body, cookies or `Authorization`.
- **Context.** Everything in the context is supplied and trusted by the caller: resolved client `ip`, arrival `timestamp` (Unix ms), `tenant` namespace, `geo`, `network` (`asn`, `datacenter`) and `verifiedBot`. Forwarding or geolocation _headers_ MUST NOT be trusted by default; only explicit adapters may read them, and only when the caller opts in.
- **Timestamp.** If `context.timestamp` is absent, the engine reads `Date.now()` exactly once per call, at the start. A supplied timestamp MUST be a safe integer representable as a `Date`; otherwise the call fails with `INVALID_TIMESTAMP`. Visitor-ID windows use this arrival timestamp, never the time async work finishes.
- **Determinism.** Same request, context and configuration MUST yield the same output (apart from hook results). Inputs are never mutated and no state is shared across calls.

## 2. Extraction

- **URL.** Malformed, relative or non-HTTP(S) URLs fail with `INVALID_URL`; no URL is manufactured. Output never contains credentials, fragment or the full query string. Hostname is normalized by the native `URL`. `pathname` is included by default and can be disabled.
- **Method.** Known standard methods are upper-cased; extension methods keep their case. A missing method is unknown, not `GET`.
- **IP.** Accept bare IPv4/IPv6 literals from context only. Reject ports, zone IDs, CIDR, non-canonical IPv4 forms (leading zeros, short forms) and hostnames with `INVALID_IP`. Canonicalize IPv6 per RFC 5952 and collapse IPv4-mapped IPv6 to IPv4. No forwarded-chain parsing. An absent IP is not an issue unless the visitor ID needs it.
- **Campaign.** UTM allowlist: `source`, `medium`, `campaign`, `term`, `content`, `id`. Native `URLSearchParams` decoding, first occurrence wins, empty values omitted.
- **Referrer.** Hostname of an absolute HTTP(S) `Referer` only. `internal` when it exactly equals the request hostname, otherwise `external` (no registrable-domain logic in v0.1). A missing or invalid referrer is not evidence of direct traffic.
- **Language.** Parse weighted `Accept-Language`; stable order for equal `q`; exclude `q=0` and `*` from the preferred language; skip malformed entries. No locale or nationality inference.
- **Limits.** Defaults (reviewed before v0.1 freeze): 4096 chars per header value, 8192 for the URL, 256 per campaign value, 32 language entries. Oversized values are omitted with `INPUT_TOO_LARGE`; an identity signal is never truncated and then hashed.

## 3. Client and classification

- **Client.** A built-in parser recognizes common browsers, operating systems and device classes, with explicit ordering for Chromium variants, iOS browsers, Android and Safari. Unknown stays absent; there is no default of "desktop" or "human". Low-entropy Client Hints (`Sec-CH-UA`, `Sec-CH-UA-Mobile`, `Sec-CH-UA-Platform`) may refine results; high-entropy hints are never requested.
- **Classification** is two independent fields plus evidence:
  - `agent`: `browser` | `bot` | `programmatic` | `unknown`
  - `purpose`: `navigation` | `prefetch` | `preview` | `resource` | `unknown`
  - `signals`: the evidence list (see API.md for the enum).
- **Evidence sources:** known crawler, preview and programmatic user agents; trusted `verifiedBot`; `Sec-Purpose` / `Purpose` prefetch; Fetch Metadata (`Sec-Fetch-Mode`, `-Dest`, `-User`); `HEAD`; trusted `network.datacenter`; bot-hook results.
- **Precedence.** `verifiedBot` or a known crawler/preview agent sets `agent: bot`, overriding browser inference. A programmatic UA (curl, HTTP libraries) sets `programmatic`. Purpose: preview before prefetch, then document navigation, then non-document resource, else `unknown`.
- **Datacenter evidence** adds the `datacenter-network` signal but does **not** change `agent` by itself: VPNs and corporate proxies are human traffic from datacenter networks. The consumer decides how to weigh it (for example, to discount email-security-scanner clicks).
- `HEAD` alone is not a bot. Conflicting evidence is preserved in `signals`. The library never discards or counts requests.

## 4. Visitor ID

- Opt-in. Available standalone (`createVisitorId`) and through the engine.
- HMAC-SHA256 via Web Crypto; full 32-byte digest, base64url without padding (43 chars).
- Requires an application `namespace`; the optional `tenant` is combined structurally and cannot override it.
- Default signals: canonical IP and raw non-blank user agent. Optional: first preferred language. A missing configured signal yields no ID and `MISSING_VISITOR_SIGNAL`.
- **Rotation.** `daily` (default, UTC), `weekly` (Monday 00:00 UTC), `monthly` (1st, UTC), `{ intervalMs }` (positive safe integer, anchored to the Unix epoch) or `never` (null bounds). Windows are half-open `[start, end)`. Overflow is rejected.
- **Payload v1.** UTF-8 JSON array in fixed order: `["reqmeta:visitor",1,namespace,tenantOrNull,rotationTag,windowStartOrNull,windowEndOrNull,[[signal,value],...]]`, signals in fixed order, explicit nulls, JSON escaping (no delimiter concatenation). Byte-level test vectors are published before v0.1.
- **Key.** A static secret only in v0.1 (external key provider _deferred_). Strings are UTF-8 (no implicit base64). Empty secrets are rejected; at least 32 random bytes are recommended. The secret is copied at factory creation and imported as a non-extractable HMAC key. Changing the secret breaks ID continuity.
- An ID identifies a signal combination within a window, not a person.

## 5. Hooks (async enrichment)

- v0.1 supports at most **one** hook per capability: `geo`, `client`, `bot`. Fallback chains of several providers are _deferred_.
- Hooks run concurrently and receive only the data their capability needs plus an `AbortSignal`, never the raw request.
- `undefined` means "no result" and is not an issue. An empty or malformed result gives `INVALID_HOOK_RESULT`; a throw or rejection gives `HOOK_FAILED`. In both cases the built-in result stands.
- Trusted `context.geo` wins over the geo hook; the hook is not called when context geo is valid.
- Hook output is whitelisted field by field and validated for type and length; unknown fields are dropped.
- **Deadline.** One optional overall `timeoutMs` plus an optional caller `AbortSignal`. When either fires, the shared signal aborts, the engine stops waiting and returns the data it has with `DEADLINE_EXCEEDED` or `ABORTED`. Late results and rejections are observed and ignored; timers and listeners are cleaned up. Synchronous blocking hooks cannot be interrupted. No retries.
- Issue order is deterministic (capability order: geo, client, bot), not completion order.

## 6. Privacy and output

- Defaults: visitor ID off; geo at country level; browser/OS versions off; timezone off; referrer hostname, campaign and pathname on (each can be disabled).
- Output and issues MUST NEVER contain: raw IP, raw user agent, original headers, cookies, body, credentials, full query, fragment, exact coordinates, ASN or network data, secrets or raw exception text.
- Disabled features are not computed: no geo hook call when geo is `none`, no IP retained when neither geo nor visitor ID needs it.
- The privacy policy is applied to built-in output and again to hook output.
- Privacy defaults do not make output anonymous or compliant with GDPR or ePrivacy; the consumer owns that assessment.

## 7. Results and errors

- `Result<T>` is discriminated by `ok`. Success carries data and zero or more issues.
- Fatal: `INVALID_URL`, `INVALID_TIMESTAMP` → `ok: false`. Everything else (bad IP, oversized header, hook failure, missing visitor signal) is recoverable and returns partial data with issues.
- Invalid configuration (empty secret, missing namespace, bad rotation, non-positive timeout) throws at factory time.
- Issues carry a code and bounded identifiers (stage, capability) only, never raw values or causes.
- `local()` output equals `analyze()` output minus visitor ID and hook refinements, and its issues are a prefix of `analyze()`'s issues.
- All output is plain JSON-serializable data; absent optional fields are omitted.
