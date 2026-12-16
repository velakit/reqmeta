# Testing

Bun test is the primary suite. Fixtures are synthetic or licence-reviewed; never real visitor IPs or logged user agents. Example IPs come from documentation ranges (RFC 5737 `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`; RFC 3849 `2001:db8::/32`).

## Matrix

| Area           | Cases                                                                                                                                                                                                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input          | Native `Request`, structural reader, case-insensitive headers, only allowlisted headers read, missing method, invalid/relative/non-HTTP URL, invalid or absent timestamp, oversized values, body never read, `Issue.field` set                                         |
| Campaign       | Duplicate UTM first wins, empty and percent-encoded values, query and fragment never emitted                                                                                                                                                                           |
| Referrer       | Absent, invalid, non-HTTP, internal, external                                                                                                                                                                                                                          |
| Language       | Weights, ties, `*`, `q=0`, malformed entries, entry limit                                                                                                                                                                                                              |
| IP             | IPv4, compressed IPv6, longest zero run and ties, mapped IPv6, leading zeros, ports/zones/CIDR rejected, forwarding headers ignored                                                                                                                                    |
| Client         | Chrome, Edge, Opera, Samsung Internet, Firefox, Safari, iOS Chrome/Firefox, Android WebView, unknown UA, Client Hints conflicts                                                                                                                                        |
| Classification | Navigation, prefetch, speculation-rules prerender, messenger previews, every bot category, AI crawler vs user-triggered AI fetch, curl, `HEAD`, datacenter via context and via `isDatacenter` (including a throwing callback), verified bot, conflicts, nothing at all |
| Channel        | Each channel from `utm_medium` and from referrer, medium precedence, AI and webmail before search, dot-boundary matching (`notfacebook.com` is not social), search country domains, internal and missing referrer, privacy switch                                      |
| Visitor ID     | RFC 4231 vectors, golden payload bytes and IDs, namespace/tenant separation, Unicode and delimiter ambiguity, equivalent IPs, missing signals, signal order, secret copied                                                                                             |
| Rotation       | Before/at/after UTC day, week, month; leap day; year rollover; custom interval; `never`; overflow                                                                                                                                                                      |
| Geo hook       | Sync and async, `undefined`, malformed/empty result, extra fields dropped, throw/reject, skipped for trusted context geo, missing IP or `geo: 'none'`                                                                                                                  |
| Deadline       | Timeout, pre-aborted signal, caller abort, late resolve/reject ignored, no leaked timers or listeners, visitor ID unaffected                                                                                                                                           |
| Privacy        | No raw IP/UA/headers/network/exception/secret in output; versions and geo precision enforced; disabled features skip work                                                                                                                                              |
| Results        | Fatal vs partial, `inspect()` consistent with `analyze()` and its issues a prefix, no mutation, no cross-call state                                                                                                                                                    |
| Adapters       | Cloudflare `cf` shapes (placeholder countries, region code), Vercel headers (URI-encoded city), Netlify context, Node `IncomingMessage` (relative URL, `origin`, socket IP, `trustProxy` hop counting, array headers); missing data omitted without throwing           |
| Packaging      | `npm pack --dry-run` contents, Node and Bun smoke from built output, DOM-only declaration check                                                                                                                                                                        |

Property tests for IP canonicalization idempotence, rotation-window containment, payload unambiguity and ID determinism. Agent fixtures use user-agent strings published in vendor documentation. Differential checks against `isbot`/`bowser` as dev-only references, treating disagreement as something to investigate. Every fixed classification or privacy bug gets a regression fixture.

## Runtimes

Node 22+, pinned Bun and Cloudflare Workers (workerd via Miniflare, `verification/workers-smoke.mjs`) in CI; Deno later. Claim only what CI runs.

## Benchmarks (later)

Record hardware, runtime versions, warm-up, sample sizes and fixture mix. Measure `inspect()`, `analyze()` without hooks, visitor ID with a warm key, and package size. No performance claims before a baseline exists.
