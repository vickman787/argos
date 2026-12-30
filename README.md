# Argos

**A hundred eyes on every Meteora launch.**

Before you buy the launch, open its case file. Paste a Meteora DBC (Dynamic
Bonding Curve) pool address or token mint and Argos reads the creator, fees,
lock and graduation terms from chain, then scores them against real launches.
No wallet, no signup.

Live: https://argos.verdiktlabs.site

Built for Meteora Shipmas, Challenge 5 (Ship It), devnet tier. Argos launched
its own demo token on Solana devnet through DBC and runs on it end to end.

> When Argos died, Hera set his hundred eyes into her peacock's tail.

## Who it is for

Buyers checking a launch before buying. A DBC launch's terms — how hard the
anti-sniper fee bites, what share of fees the creator keeps, whether graduation
liquidity is locked or can walk away, where the curve migrates — are all on
chain, but they sit in config accounts nobody opens before aping. Argos opens
them, puts each number next to where it sits among real launches, and stamps
the file TERMS CLEAN, CAUTION or RED FLAGS.

## Evidence

1. **Real baseline, stated honestly.** 99 real DBC launches sampled
   systematically across Meteora's DBC index (1,971,881 pools at sampling time,
   2026-12-30) and read from Solana mainnet. The median sampled launch
   permanently locks **0%** of its graduation liquidity and charges a flat
   **25 bps** fee with no anti-sniper decay. Dataset and method ship in the
   repo (`data/baseline-a.json` + `data/baseline-b.json`, `docs/METHOD.md`); the site reads the file, no
   hand-typed numbers.
2. **A real devnet launch, not a mock.** Argos (ARGOS) was launched on Solana
   devnet via DBC: config, pool and a first 0.01 devnet SOL buy, all finalized.
   Pool `CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj`, mint
   `8t2zf5BTbic7np3gSXeFeoHXA9eusGLX4Vhssn8xnJRL`. Exact preset, addresses and
   explorer links in `docs/PROOF.md`.
3. **Argos passes its own checks.** The demo preset (50% to 1% anti-sniper
   decay over 300 seconds, 100% permanent-locked graduation liquidity, DAMM v2
   migration, immutable metadata) scores **7 pass / 0 warn / 0 red flags**
   against the baseline. A real mainnet example in the sample, Fronk, scores
   5 pass / 0 warn / 1 red flag — its red flag is 0% permanent locked
   liquidity, exactly the median behaviour.
4. **Holder reads are bounded and honest.** Holder concentration races two
   retry-free reads in parallel (largest accounts + token-account scan,
   curve vault excluded) inside a 4-second budget, so it never blocks the
   verdict or the share card. Mainnet Fronk reads via the scan (top holder
   99.99% of supply across 7 token accounts, shown as info after
   graduation). The devnet demo still cannot be read through the public
   devnet RPC (SPL Token accounts are excluded from its secondary indexes,
   and largest-account reads are rate-limited), so its case file says
   "not readable" — fast — instead of inventing a number. A server-side
   provider RPC (`SOLANA_RPC_URL` / `SOLANA_DEVNET_RPC_URL` env, never
   client-exposed) makes both reliable.
5. **Shareable verdicts and creator history.** Every case file generates a
   1200×630 verdict card (`/api/share-card`, also the case page's og:image)
   with stamp, counts and headline terms, plus copy-ready post text — Argos
   never auto-posts. The creator section counts every DBC pool whose creator
   field is that wallet, straight from the DBC program accounts: the devnet
   demo creator has exactly 1 launch; a sampled mainnet serial creator has
   41, all graduated, median liquidity locked 0%. Meteora's DBC index has no
   creator filter (verified live), so this is an on-chain count, with
   aggregates withheld above 500 pools rather than estimated.
6. **Compare two launches.** `/compare` stamps both verdicts side by side and
   marks the safer side on eight terms (locked liquidity, anti-sniper fee,
   steady fee, creator share, graduation, metadata authority, holder
   concentration, creator history), with ties and not-readable terms labelled
   instead of guessed. The preset — Argos devnet vs mainnet Fronk — ties 3–3
   on terms, and Argos is named safer only because it carries no red flag
   against Fronk's one. Compare links are shareable
   (`/compare?a=…&an=devnet&b=…&bn=mainnet`); cross-network compares are
   labelled. "Safer terms" is never presented as a buy signal.
7. **Discovery strip, labelled honestly.** Home shows eight launches from the
   first page of Meteora's DBC index with config-terms-only counts. The index
   is not chronological (verified live: `created_at` jumps around, some
   entries are 0), so the strip says "From the DBC index", never "latest".
8. **Tests, build, stress.** 35/35 Vitest tests pass (address parsing incl.
   pasted-URL extraction, percentiles, verdict thresholds, config extraction,
   share text/card terms, creator aggregation, holder math/fallback/timeout,
   compare winner/tie/overall/URL rules), typecheck clean, production build
   passes. A purpose stress run (`scripts/stress.ts`, `scripts/phone-walk.ts`,
   results in `docs/STRESS.md`) covers mint vs pool on both networks,
   wrong-network and garbage input, non-DBC and Token-2022 mints, compare
   edge cases, share-card failures, creator bounds and every public route:
   43 pass / 0 fail, phone and desktop walks clean.

## How Meteora is used

| Piece | Where | What it does |
| --- | --- | --- |
| DBC program `dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN` | `lib/chain.ts`, `scripts/launch-devnet.ts` | Same program ID on mainnet and devnet, per Meteora's DBC developer guide |
| `@meteora-ag/dynamic-bonding-curve-sdk@2.0.0` (pinned) | `lib/chain.ts` | `getPool`, `getPoolConfig`, `getPoolByBaseMint` reads for every case file |
| DBC SDK launch flow | `scripts/launch-devnet.ts` | `createConfig2`, `createPool`, `swapQuote2` + `swap2` for the devnet ARGOS launch and first buy |
| DBC index `dbc.datapi.meteora.ag/pools` | `lib/chain.ts`, `scripts/baseline.ts` | Identity lookup (mint to pool) and baseline sampling; scored terms always read from chain |
| Solana RPC (mainnet read-only, devnet) | `lib/chain.ts`, `lib/holders.ts` | Pool/config accounts, reserves, bounded holder reads. Server-only env overrides `SOLANA_RPC_URL` / `SOLANA_DEVNET_RPC_URL` (legacy `SOLANA_MAINNET_RPC` / `SOLANA_DEVNET_RPC` also honoured) |

## Measured

| Measure | Value |
| --- | --- |
| Baseline sample | 99 readable of 100 attempted, from an index of 1,971,881 pools |
| Median permanent locked liquidity | 0% |
| Median starting / ending fee | 25 bps / 25 bps (flat, no decay) |
| Creator fee share | Bimodal: median 0%, 75th percentile 100% |
| Graduation threshold (SOL-quoted, n=87) | Median 64.32 SOL |
| Devnet demo verdict | 7 pass / 0 warn / 0 red flags, TERMS CLEAN |
| Mainnet example (Fronk) verdict | 5 pass / 0 warn / 1 red flag, graduated |
| Tests | 35/35 passing, typecheck and production build clean |
| Purpose stress (`docs/STRESS.md`) | 43 pass / 0 fail; non-DBC mint plain-404 in ~0.4s |
| Compare preset (Argos devnet vs Fronk) | Terms tied 3–3, 1 tied, 1 not readable; Argos safer on red flags (0 vs 1) |
| Cold case read (measured 2026-12-30) | ~2.3s local for devnet demo and Fronk; holder read budget 4s, no retries |
| Creator history (serial mainnet creator sampled) | 41 launches, 41 graduated, median locked 0% |

## Verify in 90 seconds (no keys)

```bash
npm install
npm test
npm run build
npm run start
```

Open the home page, click **Try the devnet Argos launch**, and compare the case
file with the pool on Solana Explorer (devnet):
https://explorer.solana.com/address/CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj?cluster=devnet

Then click **See a mainnet example (Fronk)** for a real graduated launch, and
open the Baseline screen for the sample behind every percentile.

## Screens

- Home — paste a pool, mint or explorer link; devnet demo / mainnet example
  chips; "From the DBC index" discovery strip with config-terms counts.
- Case file — verdict stamp, scored terms with baseline percentiles, shareable
  verdict card (copy link / post text / download), creator history counted
  on-chain, raw terms, explorer links.
- Compare — two launches side by side, safer-side marker per term, shareable
  compare link, Argos-vs-Fronk preset.
- Baseline — sample method, distributions, dataset download.
- Method & Proof — scoring thresholds, honest limits, devnet launch proof.

Screenshots (desktop and phone) are in `docs/`.

## Build findings (stress run, 2026-12-30)

Full table in `docs/STRESS.md`. Bugs found by racing the real flows and fixed
before entry: pasted explorer URLs were rejected (now the address is
extracted, and a tx signature can never be sliced into a fake address);
non-DBC and wrong-network reads paid both networks sequentially (~8s for a
Token-2022 mint, now ~0.4s with parallel resolution); case and creator reads
had no hard budget (now 30s / 25s with plain errors, never a fake
"not found"); copy and compare links were under 40px tap targets (now
40–44px). Remaining sub-40px items are inline text links in sentences.

## Honest limits

- Argos reads launch terms, not people. Creator history covers this one
  wallet's DBC pools; it cannot see the creator's other wallets, off-chain
  promises, or future demand. TERMS CLEAN is not a buy signal.
- The baseline is a cross-section of indexed launches, not a hall of fame.
  Beating the median is a low bar when the median locks nothing; verdicts use
  fixed thresholds for that reason.
- Holder concentration can be unreadable through public RPCs and is labelled
  as such when it is.
- Mainnet is read-only. The only transaction Argos ever sent is its own
  devnet demo launch. No mainnet spending, no real funds.
- The demo token's on-chain metadata URI is empty; its icon and metadata JSON
  ship in `public/` and are not claimed as on-chain.

## Status

Live at https://argos.verdiktlabs.site (Vercel project `argos`, production,
deployment protection off). X post and Shipmas submission are pending approval. Entry account is the lab account
@verdiktlabs for both Know Your Builder and the entry post; draft post and
submit-form fields are in `docs/POST.md`.
