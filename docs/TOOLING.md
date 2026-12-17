# Tooling

Mirrors [QueryKeep](https://github.com/velakit/querykeep), without its RxJS dependency.

## Scaffold

Created with Better-T-Stack 3.49.3 (pinned, not `@latest`) and `--no-git` so git could be initialized with the local `yarychh` identity first:

```sh
bunx create-better-t-stack@3.49.3 reqmeta --frontend none --backend none --runtime none \
  --database none --orm none --api none --auth none --payments none \
  --addons starlight lefthook --examples none --db-setup none \
  --web-deploy none --server-deploy none --no-git --package-manager bun --install
```

Removed afterwards (added by newer Better-T-Stack, not used): `zod`, `varlock`, `packages/config`, root `tsconfig.json`, example docs pages. `bts.jsonc` is kept so `bunx create-better-t-stack add` keeps working.

## Workspace

- Root `reqmeta-workspace` (private), workspaces `apps/*` and `packages/*`, Bun 1.4.5 pinned via `packageManager`, committed `bun.lock`.
- `packages/reqmeta`: ESM, `tsc` build to `dist`, exports `.` plus adapter subpaths `./cloudflare`, `./vercel`, `./netlify`, `./node`, `sideEffects: false`, `files: [dist, README.md]`, no runtime dependencies, Node `>=22`.
  - `tsconfig.json` — emit build, no ambient types.
  - `tsconfig.check.json` — strict check of `src` and `test` with Node types.
  - `tsconfig.dom.json` — checks `verification/` against the built declarations with DOM types only.
- Dev-only: `miniflare` (pinned exact) runs the Workers smoke test in workerd.
- Lint and format: ESLint 10 (typescript-eslint, import-x, unicorn subset, stylistic), Prettier, Lefthook pre-commit (Prettier then ESLint on staged files). `reqmeta` self-imports in `verification/` are exempt from `import-x/no-unresolved` because they resolve from `dist` after a build.

## Root scripts

`build`, `test`, `check-types`, `lint`, `lint:fix`, `fmt`, `fmt:check`, `dev`.

## Docs

`apps/docs` is Astro Starlight with `site: https://velakit.github.io`, `base: /reqmeta`, a remark plugin that prefixes root-relative links with the base, and `starlight-links-validator`. Planned navigation: Start (install, quickstart), Concepts (trusted context, lifecycle, classification and bot categories, channels, visitor ID, privacy and limits), Guides (choosing a geo source, Cloudflare, Vercel, Netlify, Node, Bun/Deno/Hono recipes, counting recipe, link-shortener demo), Reference (API, config, issues), Project (roadmap). Pages that describe unimplemented features are labelled as planned. Theme: `src/styles/theme.css` (Velakit palette from the International Code of Signals; Archivo, Atkinson Hyperlegible Next and IBM Plex Mono self-hosted through Fontsource, so no third-party font requests). The landing hero (`src/components/Hero.astro`, `RequestShowcase.astro`) runs `@velakit/reqmeta` at build time on synthetic requests and fails the build if a raw IP, user agent or query string appears in the output, so the docs build must run after the library build, as CI and Pages already do.

## GitHub Actions

- `ci.yml` — PRs and `main`: frozen install, build, format, lint, typecheck, tests, docs build, Node, Bun and Workers smoke, DOM type check, `npm pack --dry-run`. Read-only token.
- `pages.yml` — `main` and manual: builds `apps/docs/dist` with `withastro/action` and deploys to the `github-pages` environment. Requires Pages source set to GitHub Actions.
- `publish.yml` — on a published GitHub release: tag must equal `v<version>`, full verification, skip if the version already exists, `npm stage publish` via npm trusted publishing (OIDC). Staging needs no 2FA; the version goes live only after the maintainer approves it on npmjs.com (or with `npm stage approve`) using a security key, so no release reaches users without a human check. npm accepts a trusted publisher only on an existing package, so the first version is published by hand; then configure the trusted publisher (`velakit/reqmeta`, `publish.yml`, no environment, "Allow npm publish" off) on `@velakit/reqmeta` at npmjs.com and disallow token publishing.

Nothing is pushed, deployed or published without the maintainer's approval.
