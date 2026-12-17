---
title: Install
description: Add reqmeta to a server-side TypeScript or JavaScript project.
---

:::caution[Unreleased]
v0.1 is implemented and tested but not yet published to npm. Until it is, the install command below will not work.
:::

```sh
npm install @velakit/reqmeta
# or: bun add @velakit/reqmeta / pnpm add @velakit/reqmeta / yarn add @velakit/reqmeta
```

## Requirements

- An ES module project. reqmeta ships ESM only.
- A runtime with standard Web APIs: `URL`, `Headers`, Web Crypto and `AbortSignal`. CI runs the package on Node.js 22+, Bun and Cloudflare Workers (workerd). Deno, Vercel and Netlify use the same APIs but are not part of CI yet.
- No runtime dependencies. reqmeta never reads environment variables, files or the network.

## Entry points

| Import               | Contents                                                |
| -------------------- | ------------------------------------------------------- |
| `reqmeta`            | `createReqmeta`, `createVisitorId` and all types        |
| `reqmeta/cloudflare` | `fromCloudflare(request)`                               |
| `reqmeta/vercel`     | `fromVercel(request)`                                   |
| `reqmeta/netlify`    | `fromNetlify(context)`                                  |
| `reqmeta/node`       | `fromNode(req, options)` for `node:http`, Express, Nest |

Next: [Quickstart](/start/quickstart/).
