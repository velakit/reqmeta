---
title: Status and roadmap
description: What exists today and what is planned for reqmeta.
---

reqmeta has no released version. The repository currently holds the workspace, tooling and planning documents.

## Planned for v0.1

1. **Request parsing:** URL, headers, trusted IP, UTM campaign, referrer and language, with bounded inputs.
2. **Classification:** basic browser, OS and device parsing; who sent the request and why, with the evidence behind it.
3. **Visitor ID:** HMAC-SHA256 with rotation windows and published test vectors.
4. **Engine and privacy:** a configured engine with synchronous local output, optional async geo and client hooks, and a privacy policy.

## After v0.1

A Cloudflare Workers adapter, a link-shortener example and runtime smoke tests, followed by provider fallback chains, external key providers and further adapters if real use asks for them.
