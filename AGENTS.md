# AGENTS.md

Operating notes for AI coding agents (Claude Code, Codex, Cursor, Copilot and others) working in this repository. Everything here is derived from the files actually in the tree, so trust it over guesses, and update it when the facts change.

## What this repository is

carsearch is a TypeScript car search engine. Source adapters in `src/sources/` crawl listing sites (plain HTTP or Playwright Chromium), `src/core/` normalizes and dedupes by VIN, `src/store/` keeps listings and price history in SQLite or Postgres (`DATABASE_URL`), and `src/api/server.ts` serves the Hono JSON API and the UI in `web/`. The code is proprietary: do not copy it elsewhere.

- Source: https://github.com/nirholas/carsearch
- Primary language: TypeScript
- License: Other (see the LICENSE file)

## Repository layout

- `src/cli.ts`: the `carsearch` CLI (`sources`, `probe`, `search`, `comps`, `vin`, `recalls`, `ask`)
- `src/sources/`: `registry.ts` (every known source, 133) and `index.ts` (the 64 wired adapters)
- `src/core/`, `src/transport/`, `src/enrich/`, `src/store/`, `src/nl/`, `src/api/`
- `web/`: the UI the server serves
- `tests/`: `node --test` suite with fixtures in `tests/helpers`
- `scripts/`: backfills, probes and deploy checks
- `docs/`: ranking, facets, market data, source survey, deploy, roadmap
- `plugins/carsearch/`: Claude Code plugin with the `car-market-search` skill

Tests live in `tests/`. Add or update a test next to the code you change.

## Setup

Node `^22.20.0 || >=24.5.0`.

```bash
npm install
npx playwright install chromium   # browser-transport adapters and browser tests
```

## Commands

| Task | Command |
|---|---|
| dev | `npm run dev` |
| build | `npm run build` |
| test | `npm test` (browser tests skip until `npx playwright install chromium`; `CARSEARCH_REQUIRE_BROWSER=1` makes that a failure) |
| typecheck | `npm run typecheck` |
| build image | `docker build .` |

Run the test and lint commands above before you consider a change finished. If a command fails on code you did not touch, say so in your report instead of silently skipping it.

## Conventions

- TypeScript runs in strict mode; do not loosen `tsconfig.json` to make an error go away.
- `.env` files are gitignored; never commit credentials, and read configuration from environment variables.
- Commit messages follow Conventional Commits (`type(scope): summary`), matching the existing history.
- Read the surrounding code before adding to it, and match its naming, file organisation and error-handling style.
- Keep `README.md` accurate: if a change alters behaviour, commands or configuration, update the docs in the same commit.
- Do not leave TODO comments, stub functions, placeholder data or commented-out code behind. Finish what you start or leave it out.
- Small, focused commits with a subject line that describes the change, not the act of committing.

## Where to raise things

- Bugs and feature requests: https://github.com/nirholas/carsearch/issues
- Questions and ideas: https://github.com/nirholas/carsearch/discussions
- Security issues: report privately at https://github.com/nirholas/carsearch/security/advisories/new, never in a public issue.
