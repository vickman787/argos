# Argos — method

How Argos reads a Meteora DBC launch, where the baseline comes from, and what
the verdicts do and do not mean.

## Reading a launch

Paste a DBC pool address or a token mint. Argos resolves it on Solana mainnet
(read-only) or devnet:

- Pool address: read directly with the DBC SDK (`getPool`, then `getPoolConfig`
  on the pool's config account).
- Mint on mainnet: resolved to its pool through Meteora's DBC index
  (`https://dbc.datapi.meteora.ag/pools`), then read on-chain the same way.
  The index supplies identity fields only (names, mints, creator, config
  address); every scored term is read from chain.
- Mint on devnet: resolved with the SDK's `getPoolByBaseMint`.

Fields extracted from the pool and config accounts: creator, fee claimer,
leftover receiver, base fee (cliff fee and scheduler factors), dynamic fee
enabled or not, creator trading-fee percentage, migration target and quote
threshold, permanent-locked and unlocked liquidity percentages, metadata
authority option, quote reserve and graduation progress, and holder
concentration. If a field cannot be read, the case file says "not readable"
instead of guessing.

Fee scheduler reading, verified against SDK 2.0.0: `firstFactor` is the number
of periods, `secondFactor` the period frequency, `thirdFactor` the reduction
factor. The starting fee comes from `feeNumeratorToBps(cliffFeeNumerator)` and
the ending fee from `calculateFeeSchedulerEndingBaseFeeBps`.

## The baseline

Every percentile in a case file comes from `data/baseline-a.json` + `data/baseline-b.json` (two shards of one dataset, merged in `lib/baseline.ts`), sampled by
`scripts/baseline.ts` (`npm run baseline`) on 2026-12-30. The site reads that
file; no number is hand-typed.

Method: systematic sample across Meteora's DBC index — the first entry of every
150th page (page_size 20), 100 pages spread across the first 15,000 pages. The
index held 1,971,881 pools at sampling time and its ordering is not
chronological, so this is a cross-section of indexed launches, not only recent
ones. Each sampled pool and config was read from Solana mainnet (read-only).
100 launches were attempted; 99 had readable pool and config accounts and form
the baseline. The one unreadable launch was excluded and counted.

Distributions in the sample:

| Field | n | min | 25th | median | 75th | max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Starting fee (bps) | 99 | 1 | 25 | 25 | 150 | 9,900 |
| Ending fee (bps) | 99 | 1 | 25 | 25 | 100 | 4,000 |
| Creator fee share (%) | 99 | 0 | 0 | 0 | 100 | 100 |
| Permanent locked liquidity (%) | 99 | 0 | 0 | 0 | 100 | 100 |
| Unlocked liquidity (%) | 99 | 0 | 0 | 89 | 100 | 100 |
| Graduation threshold, SOL-quoted only (SOL) | 87 | ~0 | 10.95 | 64.32 | 85 | 600 |
| Pool creation fee (SOL) | 99 | 0 | 0 | 0 | 0 | 0 |

Headline finding: the median sampled launch permanently locks **0%** of its
graduation liquidity and charges a flat **25 bps** fee with no anti-sniper
decay. Creator fee share is bimodal — most launches sit at 0% or 100%.

Percentiles are context only. A percentile says where a launch sits in this
sample; it never changes a verdict. Percentiles are only shown when the sample
for that field has at least 10 launches.

## Scoring thresholds

Verdicts use fixed thresholds in `lib/scoring.ts`, shown on the Method screen:

| Check | Pass | Warn | Red flag |
| --- | --- | --- | --- |
| Anti-sniper scheduler starting fee | ≥ 1000 bps | ≥ 300 bps | < 300 bps |
| Flat fee, no scheduler | ≤ 200 bps | ≤ 500 bps | > 500 bps |
| Steady / ending fee | ≤ 200 bps | ≤ 500 bps | > 500 bps |
| Creator fee share | ≤ 50% | ≤ 80% | > 80% |
| Permanent locked liquidity | ≥ 50% | ≥ 10% | < 10% |
| Migration target | DAMM v2 | DAMM v1 (deprecated) | — |
| Metadata authority | Immutable | Mutable | — |
| Dynamic fee | Enabled | — | Disabled is shown as info |
| Top-10 holders (excluding curve vault) | ≤ 30% | ≤ 60% | > 60% |

Holder concentration is shown as info, not scored, when the pool has already
graduated (the top holder is then likely the migrated pool vault) or when it
cannot be read.

The stamp on a case file: **TERMS CLEAN** when nothing warns or fails,
**CAUTION** when something warns, **RED FLAGS** when something fails. A clean
stamp means the launch terms pass these checks. It is not a promise the token
is a good buy.

## Creator history

Meteora's DBC index has no creator filter: verified live 2026-12-30,
`query=<creator>` returns 0 pools and a `creator=` parameter is ignored
(total stays the whole index). So creator history is counted on-chain with
`getProgramAccounts` on the DBC program, memcmp-filtered on the VirtualPool
discriminator (offset 0) and creator pubkey (offset 104; config at 72,
activation point at 296, isMigrated at 305 — offsets verified against known
pool accounts on mainnet and devnet). The count is complete for pools that
still exist on-chain. Shown: up to 10 launches, most recent first by
activation point, each with graduated state, permanent-lock % and verdict
counts from its config terms (holder concentration excluded from those
counts). Graduated count is computed up to 500 pools; median lock up to 50.
Above 500 — shared launchpad wallets can hold 200,000+ pools — aggregates
are withheld and the first 10 returned are shown, labelled as such. A partial
scan is never presented as complete history. Sampled live 2026-12-30: devnet
demo creator 1 launch; Fronk's creator 1; a serial mainnet creator 41
launches, 41 graduated, median locked 0%.

## Shareable verdict card

`/api/share-card?address=<pool>&network=<network>` renders a 1200×630 card
from the same case read as the case page (shared 5-minute cache): stamp,
pass/warn/red counts, liquidity locked, anti-sniper fee and creator share
with baseline percentiles. It is also the case page's og:image. Copy-ready
post text is generated in `lib/share.ts`; Argos never posts it.

## Comparing two launches

`/compare?a=<pool-or-mint>&an=<network>&b=<pool-or-mint>&bn=<network>` reads
both case files in parallel (same caches and bounded holder budget) and marks
the safer side on eight terms: permanent locked liquidity (higher wins),
anti-sniper fee (verdict rank first, then decaying scheduler over flat fee),
steady fee (lower), creator fee share (lower), graduation (graduated beats
on-curve, then curve progress), metadata authority (immutable beats mutable),
top-10 holder concentration (lower; no marker when either side is not
readable), and creator history (higher median locked liquidity, fewer prior
launches breaks a tie). Ties are labelled tied. The overall "safer terms"
line appears only with a margin of two or more term wins, or a smaller margin
backed by fewer red flags — the Argos-vs-Fronk preset ties 3–3 on terms and
Argos is named safer on its 0 red flags against Fronk's 1. Otherwise Argos
says there is no clear safer side. Cross-network compares are labelled;
holder reads and creator history stay on each launch's own network.

## Honest limits

- Argos reads launch terms. It does not read the creator's other wallets,
  off-chain promises, social accounts, or whether anyone will buy.
- The baseline is a cross-section of the DBC index, not a curated set of good
  launches. Being above the median is not the same as being safe — the median
  launch locks nothing.
- Holder concentration depends on RPC access. Measured 2026-12-30: public
  RPCs hard-429 `getTokenLargestAccounts` on mainnet and devnet, and the
  public devnet RPC excludes SPL Token accounts from secondary indexes, so
  neither route reads the Argos devnet demo there. Argos races both routes
  in parallel with raw, retry-free calls inside a 4-second budget (6s on a
  provider RPC) and excludes the bonding-curve vault; first success wins
  and the case file names the route used. Mainnet Token-2022 launches read
  via the token-account scan (Fronk: 7 accounts, top 10 hold 99.99%). When
  both routes fail, the check shows "not readable", is not scored, and the
  case/card still render in seconds. Setting server-only
  `SOLANA_RPC_URL` / `SOLANA_DEVNET_RPC_URL` (a provider RPC with an
  unrestricted key; domain-restricted keys break server-side) makes holder
  reads reliable on both networks.
- Graduation progress is quote reserve against the config's migration
  threshold at read time. It moves with every trade.
- Mainnet data is read-only. Argos never asks for a wallet, never signs, and
  never sends a mainnet transaction. The only launch Argos made is its own
  devnet demo (see `docs/PROOF.md`).
