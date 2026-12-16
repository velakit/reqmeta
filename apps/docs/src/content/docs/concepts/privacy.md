---
title: Privacy and limits
description: Defaults, switches, and what reqmeta never outputs.
---

```ts
createReqmeta({
  privacy: {
    geo: 'country', // 'none' | 'country' | 'region' | 'city'
    versions: false, // browser and OS versions
    timezone: false,
    pathname: true,
    referrer: true, // referrer hostname only
    campaign: true,
    channel: true,
    language: true,
  },
});
```

The values above are the defaults. The visitor ID is off until you configure it.

## Never in the output

Raw IP, raw user agent, original headers, cookies, body, credentials, the full query string, the URL fragment, coordinates, ASN or network data, secrets and exception text. Issues carry codes and field names only.

## Disabled means not computed

With `geo: 'none'` the geo hook is never called. When neither the geo hook nor the visitor ID needs the IP, it is not read at all. The policy is applied to built-in output and again to hook output.

## Still personal data

Paths and campaign values can carry personal or confidential data; turn them off if yours do. City-level geo plus a timestamp plus a visitor ID makes people far easier to re-identify, which is why it is opt-in. A visitor ID is pseudonymous, not anonymous. These defaults do not make your analytics anonymous or GDPR/ePrivacy compliant; that assessment is yours.

## Input limits

| Input                     | Limit      | When exceeded                       |
| ------------------------- | ---------- | ----------------------------------- |
| URL                       | 8192 chars | fatal `INPUT_TOO_LARGE`             |
| Each allowlisted header   | 4096 chars | header omitted, `INPUT_TOO_LARGE`   |
| Each UTM value            | 256 chars  | value omitted, `INPUT_TOO_LARGE`    |
| `Accept-Language` entries | 32         | language omitted, `INPUT_TOO_LARGE` |
| `tenant`                  | 256 chars  | dropped, `INVALID_CONTEXT`          |

Parsers avoid backtracking-prone patterns, so work stays linear in input size.
