---
title: Visitor ID
description: A rotating, scoped HMAC of IP and user agent. Not a person, not a fingerprint.
---

```ts
const meta = createReqmeta({
  visitorId: {
    secret: env.VISITOR_SECRET, // at least 32 random bytes
    namespace: 'my-app',
    rotation: 'daily', // 'weekly' | 'monthly' | 'never' | { intervalMs }
    signals: ['ip', 'userAgent'], // optionally 'language'
  },
});
```

Or standalone:

```ts
import { createVisitorId } from '@velakit/reqmeta';

const visitor = createVisitorId({ secret, namespace: 'my-app' });
const result = await visitor.generate({ timestamp: Date.now(), ip, userAgent, tenant });
```

## What it is

HMAC-SHA256 (Web Crypto, non-extractable key) over a canonical payload, encoded as 43 base64url characters. The same signals, namespace, tenant and window give the same ID; anything else gives an unrelated one.

- **Rotation** windows are UTC and half-open: daily from midnight, weekly from Monday, monthly from the 1st, custom intervals anchored to the Unix epoch. `validFrom` and `validUntil` give the window.
- **Scoping.** `namespace` separates applications; the context `tenant` separates customers. A supplied but invalid tenant yields no ID rather than a shared one.
- **Missing signals** yield no ID and a `MISSING_VISITOR_SIGNAL` issue. Values are never truncated.

## What it is not

An ID identifies a signal combination within a window, not a person. People share IPs (offices, carrier NAT) and change them (mobile, VPN); browsers update their user agent. Hashing is pseudonymization, not anonymization: anyone with the secret can recompute IDs for known inputs. Changing the secret breaks continuity.

## Payload v1

```json
["reqmeta:visitor",1,namespace,tenantOrNull,rotationTag,windowStartOrNull,windowEndOrNull,[[signal,value],...]]
```

UTF-8 JSON, fixed order, explicit nulls, signals in the order `ip`, `userAgent`, `language` whatever the configuration order. IPs are canonical (RFC 5952; IPv4-mapped IPv6 collapses to IPv4) and languages use canonical BCP 47 casing.

## Test vectors

Secret `test-secret-not-for-production-0123456789` (UTF-8), namespace `shortener`, IP `203.0.113.7`, user agent `Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0`, timestamp `1797422400000` (2026-12-16T12:00:00Z):

| Case                                 | ID                                            |
| ------------------------------------ | --------------------------------------------- |
| daily, no tenant                     | `EjMGJa-wEt3HpJK1MQBApzss-iZWViXCKfwejWiDxzY` |
| daily, tenant `workspace-42`         | `UexM3SkvOxW9YRF1MVrDdjvZDEu_SnNJFvuMASbvnFk` |
| never, signals + language `de-de`    | `4uVJQ9yR8M4AZFjlzqI9mLYXx9BPIimJQQOGrrkVb0w` |
| `{ intervalMs: 3600000 }`, no tenant | `I0UkoHs92L4dGXAiCV7JR82fgyrD6I-ugUrQPBtPWOw` |

The first payload, byte for byte:

```text
["reqmeta:visitor",1,"shortener",null,"daily",1797379200000,1797465600000,[["ip","203.0.113.7"],["userAgent","Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0"]]]
```
