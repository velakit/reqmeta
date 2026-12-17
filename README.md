# reqmeta

Workspace for the [`reqmeta`](packages/reqmeta) library and its [documentation site](apps/docs).

Published on npm as [`@velakit/reqmeta`](https://www.npmjs.com/package/@velakit/reqmeta). Docs: https://velakit.github.io/reqmeta/

## Layout

```text
apps/docs/         Astro Starlight documentation (GitHub Pages)
packages/reqmeta/  The published npm package
```

## Planning docs

Start with [AGENTS.md](AGENTS.md). Behaviour: [CONTRACT](packages/reqmeta/CONTRACT.md), [API](packages/reqmeta/API.md), [ARCHITECTURE](packages/reqmeta/ARCHITECTURE.md), [ROADMAP](packages/reqmeta/ROADMAP.md). Project: [DECISIONS](docs/DECISIONS.md), [SECURITY](docs/SECURITY.md), [TESTING](docs/TESTING.md), [TOOLING](docs/TOOLING.md), [RESEARCH](docs/RESEARCH.md).

## Scripts

```sh
bun install
bun run build        # library + docs
bun run test         # library tests
bun run check-types
bun run lint
bun run fmt:check
```

## License

MIT
