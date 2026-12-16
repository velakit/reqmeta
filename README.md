# reqmeta

Workspace for the [`reqmeta`](packages/reqmeta) library and its [documentation site](apps/docs).

> **Pre-release.** Planning and scaffolding only; no library features are implemented yet.

## Layout

```text
apps/docs/         Astro Starlight documentation (GitHub Pages)
packages/reqmeta/  The published npm package
```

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
