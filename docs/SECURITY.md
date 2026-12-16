# Security and privacy

Pre-release. No implementation or audit exists yet. Never advertise anonymity, GDPR compliance or reliable bot/human detection.

## Trust model

All HTTP input is attacker-controlled: User-Agent, Referer, Client Hints, Fetch Metadata and any forwarding or geo headers. The caller resolves the client IP, geo, network and verified-bot status from infrastructure it trusts and passes them as context. The Cloudflare adapter reads `request.cf` (set by Cloudflare, not the client); the Vercel adapter reads headers Vercel overwrites, so it is safe only on Vercel; the Netlify adapter reads the function context. The Node adapter ignores forwarding headers unless `trustProxy` names an exact hop count, which is only safe when the origin cannot be reached around those proxies. A header-based adapter used on the wrong platform lets clients forge IP and geo. No proxy-chain guessing, network requests or body access. Classification must never be used for authentication, authorization or rate limiting.

## Data minimization

The internal snapshot holds raw IP and user agent and is never returned. Output excludes raw identifying headers, query strings, fragments, credentials, coordinates, network data, secrets and exception text. Paths and campaign values can still carry personal or confidential data; disable them if needed. Disabled features skip collection and hook calls, not just output. A geo hook backed by a web service sends visitor IPs to a third party; the consumer assesses that. City-level geo with timestamps and visitor IDs raises re-identification risk, so it is opt-in. Hashing is pseudonymization, not anonymization.

## Key handling

HMAC-SHA256 via Web Crypto with namespace and tenant separation and a versioned payload. Recommend at least 32 random bytes from a CSPRNG. No default secret, no unkeyed hash fallback. Keys and raw inputs are never logged or serialized. A static secret lets anyone holding it recompute historical IDs; per-window random keys deleted afterwards (deferred feature) prevent that. The consumer owns key storage and rotation. IDs can collide (shared IP and UA) or change (new network or browser update).

## Resilience

Bound input sizes and parser work; avoid regex backtracking, prototype pollution and spreading untrusted objects. Treat hook output as untrusted and whitelist fields. No hidden fetches. Bound async waits; synchronous hooks cannot be pre-empted. Diagnostics carry codes only.

## Reporting

Use GitHub private vulnerability reporting on `yarychh/reqmeta` once the repository is public. Never post real secrets or visitor data in issues. Before v0.1, review this threat model, licences, test vectors and workflow permissions.
