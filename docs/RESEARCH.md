# Research and rationale

Links point to upstream sources, not vendored code. Pin commits and review licences before borrowing anything. No exhaustive survey or benchmark was performed.

## Prior art

| Project                                                                                                                                                                  | Lesson                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Umami ([crypto](https://github.com/umami-software/umami/blob/master/src/lib/crypto.ts), [detect](https://github.com/umami-software/umami/blob/master/src/lib/detect.ts)) | Secret-backed hashed session ID with a rotating salt; infrastructure geo before a MaxMind fallback. Avoid its string concatenation, local-calendar windows and Node APIs. |
| [Plausible data policy](https://plausible.io/data-policy)                                                                                                                | Daily salt + site + IP + UA. Deleting old salts gives stronger historical privacy than stateless time buckets (our deferred external-key mode).                           |
| [Dub](https://github.com/dubinc/dub)                                                                                                                                     | Link shortener that separates click recording, bot filtering and redirects; dedup needs app state.                                                                        |
| [Sink](https://github.com/miantiao-me/Sink/blob/master/server/utils/access-log.ts)                                                                                       | Collection separate from storage; uses `request.cf`. Stores raw IP/UA and coordinates, which we do not.                                                                   |
| [Shlink](https://shlink.io/documentation/environment-variables/)                                                                                                         | Explicit trusted proxies, optional tracking fields.                                                                                                                       |
| [Matomo Device Detector](https://github.com/matomo-org/device-detector)                                                                                                  | Device recognition is its own maintained concern; keep ours basic and pluggable.                                                                                          |
| [GoAccess](https://goaccess.io/man)                                                                                                                                      | Log-only analytics; uniqueness from IP, date and UA.                                                                                                                      |

## Overlapping packages (checked 2026-12-16)

- `request-insights` 0.2.0 — sync UA, referrer and UTM parsing. **AGPL-3.0**: do not borrow code.
- `request-signals` — header normalization and IP-candidate extraction; leaves trust to the user.
- `request-analytics` — npm name taken (2022 stub), hence `reqmeta`.

Differentiation: rotating scoped visitor ID, evidence-based classification with bot categories (including AI crawlers vs user-triggered AI fetches), referrer channels, privacy policy and platform adapters in one dependency-free MIT package.

## Licensing

A project's licence is its author's choice; copyleft obligations arise only from including copyleft code. Umami stays MIT by using permissive parts (`isbot`, Unlicense; `detect-browser`, MIT) and keeping the GeoLite2 database out of its source (downloaded at build time under MaxMind's own licence). reqmeta follows the same rule: no AGPL code or data, and any geo or network database is the consumer's choice.

AGPL-3.0 extends GPL copyleft to network use: offering a modified AGPL program to users over a network obliges you to offer them its source. Copying AGPL code or data (such as user-agent pattern lists) into reqmeta would pass that obligation to its users. Not legal advice.

## Build vs reuse

Build in-house: URL/UTM, referrer, language, IP canonicalization, classification, basic client parsing, visitor payload and rotation, hook orchestration. Use Web Crypto for HMAC.

Optional hooks the consumer can wire up: [isbot](https://github.com/omrilotan/isbot) (Unlicense), [Bowser](https://github.com/bowser-js/bowser) (MIT), [MaxMind](https://github.com/runk/node-maxmind), [tldts](https://github.com/remusao/tldts) (MIT). [UAParser.js](https://github.com/faisalman/ua-parser-js) v2 is AGPL/commercial; do not recommend it as a default.

## Link-shortener traffic

Email security gateways (Microsoft Defender Safe Links, Proofpoint, Mimecast, Barracuda) fetch every link in inbound mail, sometimes with a full browser, inflating clicks. Reported signals: datacenter source networks and clicks within seconds of delivery ([Mapp](https://docs.mapp.com/docs/why-are-my-email-clicks-inflated-understanding-machine-clicks), [Opensense](https://help.opensense.com/docs/how-does-opensense-handle-vanity-clicks-from-email-security-tools)). Request-only analysis can supply the network evidence; timing belongs to the consumer.

Messenger link previews (Slack, Discord, WhatsApp, Telegram, iMessage, LinkedIn, X) fetch on paste; iMessage reuses other crawlers' user agents. Browsers send `Sec-Purpose: prefetch` (and `prefetch;prerender` for speculation rules).

## Geo sources (for the docs guide)

Platform geo without lookups: [Cloudflare `request.cf`](https://developers.cloudflare.com/workers/runtime-apis/request/), [Vercel headers](https://vercel.com/docs/headers/request-headers), Netlify function `context`, [CloudFront headers](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/adding-cloudfront-headers.html). Local databases: [MaxMind GeoLite2](https://dev.maxmind.com/geoip/geolite2-free-geolocation-data) (EULA, account), [DB-IP Lite](https://db-ip.com/db/lite.php) (CC BY 4.0), IPinfo Lite. Database sizes and accuracy must be re-checked when the guide is written. City accuracy is much lower than country accuracy, especially on mobile carriers and privacy relays.

## AI agents

Vendor documentation for crawler and user-triggered agents: [OpenAI](https://platform.openai.com/docs/bots), Anthropic (help-centre article on its crawlers), [Perplexity](https://docs.perplexity.ai/guides/bots), [Google crawlers](https://developers.google.com/search/docs/crawling-indexing/overview-google-crawlers). Links and user-agent strings are re-checked when the list is fixed in milestone 2.

## Standards

[RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (methods, `Accept-Language`, `Referer`), [RFC 5952](https://www.rfc-editor.org/rfc/rfc5952) (IPv6 text), [RFC 4231](https://www.rfc-editor.org/rfc/rfc4231) (HMAC-SHA256 vectors), [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648) (base64url), [Fetch Metadata](https://www.w3.org/TR/fetch-metadata/), [Sec-Purpose](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Purpose), [Client Hints](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Client_hints), [Web Crypto](https://www.w3.org/TR/WebCryptoAPI/), [Cloudflare `request.cf`](https://developers.cloudflare.com/workers/runtime-apis/request/), [Cloudflare bot variables](https://developers.cloudflare.com/bots/reference/bot-management-variables) (`verifiedBot` is Enterprise + Bot Management), [EDPB ePrivacy guidance](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-22023-technical-scope-art-53-eprivacy-directive_en) (cookie-free is not automatically consent-free).
