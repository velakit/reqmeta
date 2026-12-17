# Agent handover

## Objective and authority

Build `reqmeta`, a standalone request-metadata library, following QueryKeep's repository conventions. The library is the product; the link shortener is only a demo consumer, so nothing specific to it belongs in the core. Work proceeds milestone by milestone, and only on the maintainer's instruction. Do not publish to npm, deploy Pages, push, change repository visibility or enable paid services without explicit approval.

## Read first

| Document                                                             | Role                                                 |
| -------------------------------------------------------------------- | ---------------------------------------------------- |
| [packages/reqmeta/CONTRACT.md](packages/reqmeta/CONTRACT.md)         | **Authoritative** runtime behaviour                  |
| [packages/reqmeta/API.md](packages/reqmeta/API.md)                   | Intended public TypeScript surface                   |
| [packages/reqmeta/ARCHITECTURE.md](packages/reqmeta/ARCHITECTURE.md) | Module boundaries and data flow                      |
| [packages/reqmeta/ROADMAP.md](packages/reqmeta/ROADMAP.md)           | Milestones and acceptance criteria                   |
| [docs/DECISIONS.md](docs/DECISIONS.md)                               | What is agreed, what is deferred, what is still open |
| [docs/SECURITY.md](docs/SECURITY.md)                                 | Trust model, privacy and key handling                |
| [docs/TESTING.md](docs/TESTING.md)                                   | Test matrix and verification                         |
| [docs/TOOLING.md](docs/TOOLING.md)                                   | Workspace, CI, Pages and npm publishing              |
| [docs/RESEARCH.md](docs/RESEARCH.md)                                 | Prior art and rationale                              |

If documents conflict, report it and propose a narrow amendment. Do not silently change the contract in code.

## Constraints

- One publishable package (`packages/reqmeta`) and one Starlight app (`apps/docs`) in a Bun workspace.
- Zero runtime dependencies. Web APIs only: `URL`, `URLSearchParams`, Web Crypto, `AbortSignal`, timers. No Node built-ins, framework imports, implicit I/O, env reads, storage, background work or global mutable state in the library.
- Small functional modules, explicit types, no DI container, no plugin engine, no RxJS.
- Never implement cryptographic primitives; use Web Crypto HMAC-SHA256.
- Privacy minimization and trusted-context handling are requirements, not finishing work.
- No real visitor data (IPs, user agents from logs) in tests, fixtures, docs or commits. Use documentation IP ranges (RFC 5737, RFC 3849).
- Do not copy third-party implementations or fixtures without a licence review. `request-insights` and `ua-parser-js` v2 are AGPL: do not borrow from them.

## Working method

1. Write contract tests before behaviour, one milestone at a time.
2. Keep docs, examples and Starlight pages in sync with the tested API; mark anything unimplemented as planned.
3. Before each commit run: `bun run fmt:check`, `bun run lint`, `bun run --filter @velakit/reqmeta typecheck`, `bun run test`, the library build, the runtime smoke tests, the DOM type check and the docs build. Report the actual commands and results; never claim a check that was not run.
4. Git identity for this repository is local: `yarychh <yarovenkomikhail@gmail.com>`, remote `git@github.com-yarychh:velakit/reqmeta.git`. Verify `git config user.email` before every commit; the global identity is a different (work) account.
5. Keep commits reviewable and scoped to one milestone or concern. Record deviations and open questions in the commit or PR notes.
