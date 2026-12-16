---
title: Trusted context
description: Why the client IP, geo and network come from you, not from headers.
---

reqmeta parses the request itself (URL, method and a fixed list of headers). The second argument, the **context**, holds facts the request does not contain or contains in a form anyone can forge:

| Field         | Why it is context                                                                             |
| ------------- | --------------------------------------------------------------------------------------------- |
| `ip`          | A Web `Request` has no client IP. It comes from the socket or the platform.                   |
| `geo`         | An IP contains no location. Platforms (Cloudflare, Vercel, Netlify) or a database provide it. |
| `network`     | ASN or a datacenter flag, from the platform or your own lookup. Evidence only, never output.  |
| `verifiedBot` | Bot verification needs DNS or published IP ranges. Cloudflare Bot Management can provide it.  |
| `tenant`      | Your application's namespace, for example a workspace ID. Scopes the visitor ID.              |
| `timestamp`   | Arrival time in Unix ms. Defaults to `Date.now()`, read once per call.                        |

## Why not read `X-Forwarded-For`?

Any client can send `X-Forwarded-For: 198.51.100.1` or `CF-IPCountry: US`. Whether such a header is trustworthy depends on your hosting: which proxies sit in front of your server and whether they overwrite it. Only your application knows that, so the core never reads forwarding or geo headers.

Adapters close the gap. Each reads exactly what its platform guarantees, and is safe **only** on that platform:

- [`fromCloudflare`](/guides/cloudflare/) reads `request.cf` and `CF-Connecting-IP`.
- [`fromVercel`](/guides/vercel/) reads the `x-vercel-ip-*` headers Vercel overwrites.
- [`fromNetlify`](/guides/netlify/) reads the function `context`.
- [`fromNode`](/guides/node/) reads the socket, and forwarding headers only for an explicit `trustProxy` hop count.

Invalid context values are dropped with an `INVALID_CONTEXT` [issue](/reference/issues/); they never fail the call.

## Headers reqmeta reads

`user-agent`, `referer`, `accept-language`, `sec-ch-ua`, `sec-ch-ua-mobile`, `sec-ch-ua-platform`, `sec-fetch-mode`, `sec-fetch-dest`, `sec-fetch-site`, `sec-fetch-user`, `sec-purpose`, `purpose`. Nothing else: never the body, cookies or `Authorization`.
