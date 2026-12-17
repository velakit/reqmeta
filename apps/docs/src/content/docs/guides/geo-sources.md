---
title: Choosing a geo source
description: reqmeta ships no geo database. Pick the source that fits your runtime.
---

An IP address contains no location; a database or a platform has to supply it. reqmeta never bundles one: a city database would bloat every consumer's cold start (edge bundles are limited to a few MB), go stale within weeks, and pass its licence terms on to you.

## 1. Platform geo (recommended)

Free, no lookup, no cold-start cost, and it includes city:

| Platform           | Source                                              | Adapter                                 |
| ------------------ | --------------------------------------------------- | --------------------------------------- |
| Cloudflare Workers | `request.cf` (country, region, city, timezone, ASN) | [`fromCloudflare`](/guides/cloudflare/) |
| Vercel             | `x-vercel-ip-*` headers                             | [`fromVercel`](/guides/vercel/)         |
| Netlify            | function `context.geo`                              | [`fromNetlify`](/guides/netlify/)       |
| AWS CloudFront     | `CloudFront-Viewer-*` headers (enable them first)   | pass as context yourself                |

Context geo always wins over the hook, so the hook is never called on these platforms.

## 2. A local database

Fine for long-running Node.js servers and containers, too large for most edge functions:

- **MaxMind GeoLite2** (free account, EULA with attribution and update obligations; country and city).
- **DB-IP Lite** (CC BY 4.0; country and city).
- **IPinfo Lite** (country and ASN).

Read them with an MMDB reader such as `maxmind` (MIT) and wire it as the geo hook:

```ts
import { open } from 'maxmind';
import { createReqmeta } from '@velakit/reqmeta';

const lookup = await open('/data/GeoLite2-City.mmdb'); // you download and refresh it

const meta = createReqmeta({
  privacy: { geo: 'city' },
  hooks: {
    geo: ({ ip }) => {
      const hit = lookup.get(ip);
      const country = hit?.country?.iso_code;
      const subdivision = hit?.subdivisions?.[0]?.iso_code;

      return hit
        ? {
            country,
            region: country && subdivision ? `${country}-${subdivision}` : undefined,
            city: hit.city?.names?.en,
            timezone: hit.location?.time_zone,
          }
        : undefined;
    },
  },
});
```

## 3. A web service

ipinfo, MaxMind GeoIP2 web services and similar APIs add a network round trip to every request and send your visitors' IPs to a third party. Always set a deadline:

```ts
const meta = createReqmeta({
  timeoutMs: 100,
  hooks: {
    geo: async ({ ip }, signal) => {
      const response = await fetch(`https://geo.example/${ip}`, { signal });

      return response.ok ? { country: (await response.json()).country } : undefined;
    },
  },
});
```

## Accuracy

Country is right for the vast majority of IPs. City is much less reliable, especially on mobile networks (carriers route through hub cities), VPNs and privacy relays such as iCloud Private Relay, which report an approximate region by design. Check your provider's own accuracy figures.
