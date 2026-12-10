# carsearch: one search across every car listing, with VIN dedup and sold comps

carsearch is a TypeScript car search engine that aggregates vehicle listings from marketplaces, dealer inventory, auctions and salvage yards, deduplicates them by VIN, tracks price history, and shows what comparable cars **actually sold for** next to what sellers are asking. It ships a CLI, a JSON API and a web UI.

<!-- three.ws:badges -->
[![GitHub stars](https://img.shields.io/github/stars/nirholas/carsearch?style=flat&logo=github)](https://github.com/nirholas/carsearch/stargazers) [![Last commit](https://img.shields.io/github/last-commit/nirholas/carsearch?style=flat)](https://github.com/nirholas/carsearch/commits) [![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat)](https://github.com/nirholas/carsearch/pulls) [![AI agent friendly](https://img.shields.io/badge/AI%20agents-AGENTS.md%20%2B%20llms.txt-6d5dfc?style=flat)](https://github.com/nirholas/carsearch/blob/HEAD/AGENTS.md)
<!-- /three.ws:badges -->

```bash
npm install
npx playwright install chromium
npx tsx src/cli.ts search --make porsche --model macan --max-price 40000 --min-year 2016
npx tsx src/cli.ts comps --make porsche --model macan   # median ask against median sold
npm run serve                                            # web UI and API on http://localhost:8787
```

It normalizes trim and generation from the VIN itself and decodes recalls from NHTSA, including the do-not-park flags. The source code is proprietary, see [License](#license).

## Why this exists

Every existing aggregator covers a slice. AutoTrader and Cars.com hold dealer inventory. Facebook
Marketplace and Craigslist hold most private-party supply. Bring a Trailer and Cars & Bids hold the
enthusiast market. Copart and IAA hold salvage. Manheim holds the wholesale prices that set all of
the above. Nothing spans them, and every open-source project that tried is abandoned.

Five things nobody gives you, which this project treats as first class:

1. **Deduplication by VIN.** The same car is listed on four sites at once. Listing counts everywhere
   else are inflated, and a buyer scrolling the same Macan five times has a worse experience than one
   who sees it once with five source badges.
2. **Price history.** Days-on-market and price drops are the highest-value signal in the category and
   they only exist if you snapshot daily. They cannot be backfilled, which also makes them the one
   asset a competitor cannot simply re-scrape.
3. **Sold prices, not just asks.** An asking price is what a seller hopes for. Everyone shows those.
   Nobody shows the gap between them and what the market paid.
4. **Ranking on two objectives at once.** A sort column answers "the cheapest one". Nobody asks that.
   They ask for the lowest-mileage one they can get without paying stupid money, which is a
   trade-off, so carsearch computes the Pareto frontier: the cars nothing else beats on every axis
   you ranked by. See [docs/ranking.md](docs/ranking.md).
5. **Market data that admits what it does not know.** Depreciation curves, price trends, a valuation
   for one specific car and a backtest on completed sales, each of which refuses to report a number
   the data cannot support. See [docs/market-data.md](docs/market-data.md).

## Quickstart

```bash
npm install
npx playwright install chromium

# What the registry knows about, and which adapters are wired
npx tsx src/cli.ts sources

# Check every source with BOTH transports and report drift from the registry
npx tsx src/cli.ts probe

# Run a real aggregated crawl
npx tsx src/cli.ts search --make porsche --model macan,911 --max-price 40000 --min-year 2016

# What the market actually paid, versus what sellers are asking
npx tsx src/cli.ts comps --make porsche --model macan

# Decode a VIN, including the factory generation code
npx tsx src/cli.ts vin WP1AB2A56LLB33982

# Open recall campaigns, including the do-not-park flags
npx tsx src/cli.ts recalls --make porsche --model taycan --year 2021

# Ask in plain English
npx tsx src/cli.ts ask "an old g wagon"
npx tsx src/cli.ts ask "what did a 2017 macan sell for"
npx tsx src/cli.ts ask --parse-only "porsche macan under 40k with low miles"

# Fill facet columns from data already held: cached VIN decodes and listing text
npx tsx scripts/backfill-facets.ts

# Web UI and JSON API
npm run serve      # http://localhost:8787
```

## The API

| Endpoint | Returns |
|---|---|
| `GET /api/search` | Ranked, deduplicated results. `sort` takes a preset or a blend (`mileage+price`, `mileage:2+price:1`). Every facet is a query parameter. |
| `GET /api/facets` | Every filterable attribute with its real coverage in the current scope. |
| `GET /api/market` | The market report for one model: distributions, depreciation curve, trend, backtest, and optionally a valuation for a given mileage. |
| `GET /api/listing/:id` | One stored listing with its open NHTSA recalls. |
| `GET /api/comps` | Median ask against median sold, and the spread. |
| `POST /api/ask` | Plain-English search. Returns the interpretation alongside the results. |
| `GET /api/auctions` | Live bids and completed sales. |
| `GET /api/sources` | The registry: every source, its status, transport and access method. |

```bash
# The motivating query, three ways
curl 'localhost:8787/api/search?make=Porsche&model=Macan&yearMin=2017&yearMax=2017&sort=mileage%2Bprice'
curl -X POST localhost:8787/api/ask -H 'Content-Type: application/json' \
     -d '{"q":"2017 porsche macan lowest mileage and cheapest"}'
curl 'localhost:8787/api/market?make=Porsche&model=Macan&mileage=45000'
```

## Documentation

| Doc | Covers |
|---|---|
| [docs/ranking.md](docs/ranking.md) | The Pareto frontier, blended scores, and why ranking is not done in SQL |
| [docs/facets.md](docs/facets.md) | All 35 attributes, the coverage machinery, and the unknown-value policy |
| [docs/market-data.md](docs/market-data.md) | The dashboard, the valuation model, the backtest, and every honesty rule |
| [docs/sources.md](docs/sources.md) | The full platform survey |
| [docs/wiring-a-source.md](docs/wiring-a-source.md) | How to wire the next one: the three transports, where the data hides, and how to prove it |
| [docs/deploy.md](docs/deploy.md) | Cloud Run, Cloud Build, Neon |
| [docs/roadmap.md](docs/roadmap.md) | What is not built yet |
| [docs/handoff-2026-09-08.md](docs/handoff-2026-09-08.md) | Session record: Kelley Blue Book, the third transport, and why `git log` looks truncated |

## Asking in plain English

The search box takes a sentence, not a filter form. "an old g wagon" resolves to a Mercedes-Benz
G-Class from 2011 or earlier; "what did a 2017 macan sell for" switches from asking prices to
completed sales.

Parsing runs in two passes, deterministic first:

1. **Pattern parser** (`src/nl/parse.ts`) handles the shape most searches take: a nickname, a model,
   a budget, a mileage cap, a year range, a body style, an intent. No API key, no network call, no
   latency. This is the primary, not a fallback, because paying a model round trip to read
   "porsche macan under 40k" would be slower and worse.
2. **Claude** (`src/nl/llm.ts`) handles what patterns cannot enumerate: "something reliable for a long
   commute that fits a car seat". It runs only when the pattern parser found nothing or left a
   meaningful part of the sentence unexplained. Set `ANTHROPIC_API_KEY` to enable it; without a key
   the pattern parser answers alone and says so.

Every constraint is shown back to the user. A search box that silently reinterprets the request is
worse than one that explains itself, so "old" reports the exact year it resolved to and the parse is
mirrored into the sidebar filters where it can be corrected.

## What is wired today

The nine sources below are the core set.

| Source | Role | Transport | Notes |
|---|---|---|---|
| AutoTempest | aggregator | browser | Reaches Carvana and TrueCar, which refuse direct access. Each tile names its origin site, so listings are re-attributed to where the car actually lives. |
| Exotic Car Trader | specialty marketplace | fetch | Active inventory through the site's HTMX pagination, including price and mileage. |
| Barrett-Jackson | completed auctions | fetch | Verified sold lots from the latest-event payload, including hammer price and VIN. |
| Cars.com | dealer inventory | browser | The full record is JSON in a `data-vehicle-details` attribute, richer than the rendered card. |
| CarMax | retailer | browser | The only source publishing VINs in listing markup, so it dedupes exactly. |
| Bring a Trailer | completed sales | browser | The sold-price backbone. |
| Cars & Bids | completed sales | browser | Modern enthusiast cars. |
| NHTSA vPIC | enrichment | fetch | Free VIN decode including the factory generation code. |
| NHTSA Recalls | enrichment | fetch | Free, including the park-it and park-outside flags. |

`src/sources/index.ts` wires 64 adapters in all: the table above plus Craigslist, Carvana, Copart, KBB, Hemmings, Collecting Cars, Mecum, RM Sotheby's, Gooding, PCarMarket, PistonHeads, AutoScout24, a set of dealer-group sites and several regional marketplaces. The registry in [src/sources/registry.ts](src/sources/registry.ts) tracks 133 sources across 34 countries. It is deliberately larger than the set of wired adapters: a source recorded as `blocked`
is a measurement, and it stops the next person re-testing it blindly or mistaking a known gap for an
oversight.

## Architecture

```
src/
  core/         types, normalization, plausibility, deduplication
  transport/    two-transport fetcher, browser pool, per-host throttling
  sources/      the source registry and one adapter per site
  enrich/       VIN decode and recall lookup
  store/        SQLite schema and queries, including price history
  api/          JSON API and the web UI it serves
  probe.ts      reachability prober
web/            the UI
```

### Two transports, not one

The load-bearing finding. A plain HTTP request and a real browser get different answers **in both
directions**, and neither predicts the other. A single-transport design silently loses whichever set
it cannot reach, and the failure looks like thin coverage rather than a bug.

On the morning of 7 September 2026 Cars.com served a plain fetch and blocked a browser. By that
evening it had flipped. Nothing in this codebase changed. A source declaration is a measurement with
a timestamp, never a fact, which is why `probe` exists and why it reports drift rather than assuming
the registry is right.

### Everything fails quietly, so nothing is allowed to

The recurring failure mode in this category is not an error, it is a plausible wrong answer:

- A Cloudflare challenge returns HTTP 200 with zero cards, which reads as "no cars match" rather than
  "you asked too fast". Handled by per-host pacing, waiting out JavaScript interstitials, and
  exponential backoff.
- Pairing prices to listings by page-wide regex gives every car in a line the same price. Guarded by
  asserting the ratio of distinct prices to records after every extraction.
- A flat price floor cannot tell a bad parse from a cheap car. Plausibility is measured against the
  median of a listing's own peer group instead.
- Auction sites list memorabilia. A full-scale display model sold for $2,700 and parsed as a real car.
- Rejects are stored with a reason rather than dropped, because silent filtering hides parser rot.

## FAQ

### What is carsearch?
A TypeScript search engine for used and enthusiast cars. It crawls many listing sites, merges the same car into one result by VIN, keeps a price history for each listing, and compares asking prices with completed-sale prices.

### Which sites does it search?
`npx tsx src/cli.ts sources` prints every source in the registry and which adapters are wired. 64 adapters are wired, including AutoTempest, Cars.com, CarMax, CarGurus, Bring a Trailer, Cars & Bids, Craigslist, Copart, Hemmings, Mecum, Barrett-Jackson and several international marketplaces.

### How does it deduplicate listings?
By VIN where a source publishes one, and by the matching rules in `src/core/` where it does not. CarMax is the one source that puts VINs in its listing markup, so it dedupes exactly.

### Where do the sold prices come from?
From completed auctions on sources such as Bring a Trailer, Cars & Bids and Barrett-Jackson. `carsearch comps` and `GET /api/comps` report the median ask against the median sold price and the spread.

### Can I search in plain English?
Yes: `npx tsx src/cli.ts ask "an old g wagon"` or `POST /api/ask`. A pattern parser handles common searches with no API key. Set `ANTHROPIC_API_KEY` to let Claude handle sentences the patterns cannot parse.

### Does it need a database?
No for local use: it stores listings and price history in SQLite. Production uses Postgres when `DATABASE_URL` is set, because price history can only be accumulated and must survive deploys. See [docs/deploy.md](docs/deploy.md).

### What does it need installed?
Node `^22.20.0` or `>=24.5.0` and Playwright's Chromium, since most adapters drive a real browser. Other adapters use plain HTTP.

### Is it open source?
No. It is proprietary and source-visible only. See [License](#license).

### Can I use it with Claude Code?
Yes. The repo includes a Claude Code plugin (`plugins/carsearch`) with a market-search skill that calls the CLI and API.

## License

Copyright (c) 2026. All rights reserved.

Proprietary and confidential. This is not open-source software. No permission is granted to use,
copy, modify, or distribute this code without prior written consent. See [LICENSE](LICENSE).

Third-party dependencies keep their own licenses, and every one currently in use is permissive
(MIT or Apache-2.0). Nothing copyleft is linked, so the proprietary status of this codebase holds.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nirholas/carsearch&type=Date)](https://www.star-history.com/#nirholas/carsearch&Date)

<!-- three.ws:growth -->
## Support the project

If carsearch saves you time, **[star it on GitHub](https://github.com/nirholas/carsearch)**. Stars are how other developers and AI agents find the repositories worth trusting, and they cost you one click.

Know someone who would use it? [Post on X](https://twitter.com/intent/tweet?text=carsearch%3A%20One%20search%20across%20every%20place%20a%20car%20is%20listed%20for%20sale&url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fcarsearch) · [Share on Bluesky](https://bsky.app/intent/compose?text=carsearch%3A%20One%20search%20across%20every%20place%20a%20car%20is%20listed%20for%20sale%20https%3A%2F%2Fgithub.com%2Fnirholas%2Fcarsearch) · [Share on LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fcarsearch) · [Submit to Hacker News](https://news.ycombinator.com/submitlink?u=https%3A%2F%2Fgithub.com%2Fnirholas%2Fcarsearch&t=carsearch%3A%20One%20search%20across%20every%20place%20a%20car%20is%20listed%20for%20sale) · [Share on Reddit](https://www.reddit.com/submit?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Fcarsearch&title=carsearch%3A%20One%20search%20across%20every%20place%20a%20car%20is%20listed%20for%20sale)

## Built for AI agents too

Coding agents and LLM tooling can read this repo directly: [AGENTS.md](./AGENTS.md), [llms.txt](./llms.txt), [llms-full.txt](./llms-full.txt). Point an agent at `https://github.com/nirholas/carsearch` and it has the context it needs.

## More from the same author

- [All repositories by nirholas](https://github.com/nirholas/nirholas#readme): the full catalog, grouped by topic
- [three.ws](https://three.ws): the platform for 3D AI agents with Solana wallets, a skill marketplace and x402 payments
- Questions or ideas: [open an issue](https://github.com/nirholas/carsearch/issues) or [start a discussion](https://github.com/nirholas/carsearch/discussions)

## Contributors

[![Contributors](https://contrib.rocks/image?repo=nirholas/carsearch)](https://github.com/nirholas/carsearch/graphs/contributors)

<!-- /three.ws:growth -->

<!-- nirholas:watermark -->

---

<p align="center">
  Built by <a href="https://github.com/nirholas"><b>nirholas</b></a> · <a href="https://x.com/nichxbt">@nichxbt</a> · <a href="https://github.com/nirholas">github.com/nirholas</a>
</p>

<!-- /nirholas:watermark -->
