# Testing

Bun test is the primary suite. Fixtures are synthetic or licence-reviewed; never real visitor IPs or logged user agents. Example IPs come from documentation ranges (RFC 5737 `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`; RFC 3849 `2001:db8::/32`).

## Matrix

| Area           | Cases                                                                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input          | Native `Request`, structural reader, case-insensitive headers, missing method, invalid/relative/non-HTTP URL, invalid or absent timestamp, oversized values, body never read |
| Campaign       | Duplicate UTM first wins, empty and percent-encoded values, query and fragment never emitted                                                                                 |
| Referrer       | Absent, invalid, non-HTTP, internal, external                                                                                                                                |
| Language       | Weights, ties, `*`, `q=0`, malformed entries, entry limit                                                                                                                    |
| IP             | IPv4, compressed IPv6, longest zero run and ties, mapped IPv6, leading zeros, ports/zones/CIDR rejected, forwarding headers ignored                                          |
| Client         | Chrome, Edge, Opera, Samsung Internet, Firefox, Safari, iOS Chrome/Firefox, Android WebView, unknown UA, Client Hints conflicts                                              |
| Classification | Navigation, prefetch, speculation-rules prerender, messenger previews, crawlers, curl, `HEAD`, datacenter network, verified bot, conflicts, nothing at all                   |
| Visitor ID     | RFC 4231 vectors, golden payload bytes and IDs, namespace/tenant separation, Unicode and delimiter ambiguity, equivalent IPs, missing signals, signal order, secret copied   |
| Rotation       | Before/at/after UTC day, week, month; leap day; year rollover; custom interval; `never`; overflow                                                                            |
| Hooks          | Sync and async, `undefined`, malformed/empty result, extra fields dropped, throw/reject, concurrency, deterministic issue order, zero calls when disabled                    |
| Deadline       | Timeout, pre-aborted signal, caller abort, late resolve/reject ignored, no leaked timers or listeners                                                                        |
| Privacy        | No raw IP/UA/headers/network/exception/secret in output; versions and geo precision enforced; disabled features skip work                                                    |
| Results        | Fatal vs partial, `local()` consistent with `analyze()`, no mutation, no cross-call state                                                                                    |
| Packaging      | `npm pack --dry-run` contents, Node and Bun smoke from built output, DOM-only declaration check                                                                              |

Property tests for IP canonicalization idempotence, rotation-window containment, payload unambiguity and ID determinism. Differential checks against `isbot`/`bowser` as dev-only references, treating disagreement as something to investigate. Every fixed classification or privacy bug gets a regression fixture.

## Runtimes

Node 22+ and pinned Bun in CI now; Cloudflare Workers (workerd) from milestone 5; Deno later. Claim only what CI runs.

## Benchmarks (later)

Record hardware, runtime versions, warm-up, sample sizes and fixture mix. Measure `local()`, `analyze()` without hooks, visitor ID with a warm key, and package size. No performance claims before a baseline exists.
