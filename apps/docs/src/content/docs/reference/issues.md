---
title: Results and issues
description: Every issue code, when it occurs and whether it is fatal.
---

```ts
interface Issue {
  stage: 'extraction' | 'classification' | 'enrichment' | 'visitor-id';
  code: IssueCode;
  capability?: 'geo' | 'network';
  field?: IssueField; // 'url', 'ip', 'tenant', 'geo', a header name such as 'user-agent', …
}
```

Issues carry bounded identifiers only, never raw values or exception text. Their order is deterministic: extraction, classification, then (in `analyze()`) visitor ID, then enrichment.

| Code                     | Stage          | Fatal    | Meaning                                                                              |
| ------------------------ | -------------- | -------- | ------------------------------------------------------------------------------------ |
| `INVALID_URL`            | extraction     | yes      | URL missing, relative, malformed or not HTTP(S)                                      |
| `INVALID_TIMESTAMP`      | extraction     | yes      | `context.timestamp` is not a safe integer within the `Date` range                    |
| `INPUT_TOO_LARGE`        | extraction     | URL only | A value exceeded its [limit](/concepts/privacy/#input-limits) and was omitted        |
| `INVALID_METHOD`         | extraction     | no       | Method is not an HTTP token; omitted                                                 |
| `INVALID_HEADER`         | extraction     | no       | Non-string or control-character header value, throwing reader, unparseable `Referer` |
| `INVALID_IP`             | extraction     | no       | `context.ip` is not a bare canonical IPv4/IPv6 literal                               |
| `INVALID_CONTEXT`        | extraction     | no       | Invalid `tenant`, `geo` field, `network` field or `verifiedBot`; dropped             |
| `HOOK_FAILED`            | classification | no       | `network.isDatacenter` threw (capability `network`)                                  |
| `MISSING_VISITOR_SIGNAL` | visitor-id     | no       | A configured signal (IP, user agent, language) is missing; no ID                     |
| `INVALID_CONTEXT`        | visitor-id     | no       | Invalid tenant; no ID rather than a shared one                                       |
| `VISITOR_ID_FAILED`      | visitor-id     | no       | Web Crypto failed or the window is outside the date range                            |
| `HOOK_FAILED`            | enrichment     | no       | The geo hook threw or rejected                                                       |
| `INVALID_HOOK_RESULT`    | enrichment     | no       | The geo hook returned an empty or malformed result; discarded                        |
| `DEADLINE_EXCEEDED`      | enrichment     | no       | `timeoutMs` elapsed before the geo hook finished                                     |
| `ABORTED`                | enrichment     | no       | The caller's `AbortSignal` fired                                                     |

## Thrown errors

Programmer errors throw instead of becoming issues: invalid configuration throws from `createReqmeta()`, `createVisitorId()` and `fromNode()` options; invalid per-call `analyze()` options reject the returned promise.
