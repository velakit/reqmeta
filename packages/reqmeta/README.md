# reqmeta

> **Pre-release.** Nothing is implemented yet; the API below is the plan, not a working package.

Request metadata for server-side TypeScript: turn an incoming HTTP request plus context you trust into clean, privacy-filtered analytics data.

- Request host, path and method; UTM campaign; referrer hostname; preferred language
- Basic browser, OS and device parsing
- Classification of who sent the request (browser, bot, script) and why (navigation, prefetch, preview, resource), with the evidence behind it; bots grouped into categories such as search, AI crawler, AI assistant and link preview
- Traffic channel: paid, email, social, search, AI or referral
- Optional visitor ID: HMAC-SHA256 of IP and user agent, rotating daily by default, scoped per app and tenant
- Adapters for Cloudflare, Vercel, Netlify and Node (`node:http`, Express, Fastify, Nest)
- Zero runtime dependencies; Web APIs only (Node 22+, Bun, Cloudflare Workers). Geo databases are your choice, never bundled

It does not store, count, deduplicate or track sessions. That stays with your application.

Docs: https://yarychh.github.io/reqmeta/

## License

MIT
