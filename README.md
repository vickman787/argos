# Argos

![Live](https://img.shields.io/badge/live-argos.verdiktlabs.site-2dd4bf)
![Meteora DBC](https://img.shields.io/badge/Meteora-DBC%20%2B%20DAMM%20v2-c9a227)
![Shipmas](https://img.shields.io/badge/Shipmas-Challenge%205%20submitted-12172e)
![Tests](https://img.shields.io/badge/tests-35%2F35%20%2B%20stress%2043%2F43-2dd4bf)
![License](https://img.shields.io/badge/license-MIT-c9a227)

**A hundred eyes on every Meteora launch. Before you buy the launch, open its
case file.**

Argos is a forensic case file for Meteora DBC (Dynamic Bonding Curve)
launches. Paste a pool address, token mint, or explorer/Meteora link and
Argos reads the creator, anti-sniper fee, creator cut, liquidity lock,
graduation terms and holder concentration from chain, scores every term
against 99 real DBC launches, and stamps the file **TERMS CLEAN**,
**CAUTION** or **RED FLAGS**. No wallet, no signup, no keys.

> **The money meaning.** The median real DBC launch permanently locks **0%**
> of its graduation liquidity. That is the whole risk in one number: when the
> curve graduates, nothing forces the liquidity to stay, and a buyer who
> never opened the config account finds out afterwards. Argos puts that
> number, and every term like it, in front of the buyer *before* the buy,
> next to where it sits among real launches.

| | |
| --- | --- |
| **Live app** | https://argos.verdiktlabs.site |
| **Demo video** | In the entry thread, post 10 (4:04, narrated): https://x.com/verdiktlabs/status/2138246754558734631 |
| **Entry** | Meteora Shipmas, Challenge 5 (Ship It), devnet tier — **submitted 2026-12-30, pending review** |
| **Builder profile** | Know Your Builder (KYB) under @verdiktlabs — **submitted 2026-12-30, under review**, receipt `db1be30d-d548-41bc-a787-2610da21f193` |
| **Devnet proof** | Pool [`CGitrYS3…Yr3fj`](https://explorer.solana.com/address/CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj?cluster=devnet) · Mint [`8t2zf5BT…nJRL`](https://explorer.solana.com/address/8t2zf5BTbic7np3gSXeFeoHXA9eusGLX4Vhssn8xnJRL?cluster=devnet) · Config `3FyY8vAeagTxobzKifZTFyU4jGNgufQ8WkF16NRkWkng` |
| **Compare preset** | [Argos devnet vs Fronk mainnet](https://argos.verdiktlabs.site/compare?a=CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj&an=devnet&b=5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX&bn=mainnet) |

![Argos verdict card for the devnet launch: TERMS CLEAN, 7 pass / 0 warn / 0 red flags](docs/share-card-devnet.png)

> When Argos died, Hera set his hundred eyes into her peacock's tail. The
> mark is that feather: a teal feather outline, a gold eye, an ink pupil.

## Who it is for

**Buyers about to buy a fresh launch who cannot read config terms in the buy
moment.** A DBC launch's terms — how hard the anti-sniper fee bites, what
share of fees the creator keeps, whether graduation liquidity is locked or
can walk away, where the curve migrates — are all on chain, but they sit in
config accounts nobody opens before aping. Argos opens them, puts each
number next to where it sits among real launches, and stamps the file.

Secondarily: **creators proving clean terms** (a shareable verdict card with
the stamp, counts and headline terms) and **communities sharing a verdict**
(copy-ready post text; Argos never auto-posts for anyone).

## What only Argos does

1. **Scores a launch against a measured baseline, not vibes.** Every term
   carries its percentile among 99 real DBC launches read from mainnet, and
   the dataset ships in this repo. The site reads the file; there are no
   hand-typed numbers anywhere in the UI.
2. **Counts a creator's whole launch history from chain.** Meteora's DBC
   index has no creator filter (verified live), so Argos counts DBC program
   accounts by creator field directly. A sampled serial creator has 41
   launches, all graduated, median liquidity locked 0% — that pattern is
   invisible from any single pool page.
3. **Proves itself on its own launch.** Argos launched ARGOS on Solana
   devnet through DBC with the safe preset it argues for, then scored
   itself: 7 pass / 0 warn / 0 red flags. The proof is a real pool, not a
   screenshot of a mock.
4. **Says "not readable" instead of inventing a number.** Holder reads are
   bounded and retry-free; when public RPCs refuse, the case file labels
   the check unreadable and leaves the verdict counts untouched.

## Evidence

1. **Real baseline, stated honestly.** 99 readable of 100 attempted DBC
   launches, sampled systematically (first entry of every 150th page,
   page size 20, 100 pages) across Meteora's DBC index of **1,971,881
   pools** at sampling time (2026-12-30T06:36:01Z), pool and config read
   from Solana mainnet. Index ordering is not chronological, so this is a
   cross-section of indexed launches, and the site says so. The median
   sampled launch permanently locks **0%** of graduation liquidity and
   charges a flat **25 bps** fee with no anti-sniper decay. Dataset:
   `data/baseline-a.json` + `data/baseline-b.json`; method: `docs/METHOD.md`.
2. **A real devnet launch, not a mock.** ARGOS launched on Solana devnet via
   DBC: config `3FyY8vAeagTxobzKifZTFyU4jGNgufQ8WkF16NRkWkng`, pool
   `CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj`, mint
   `8t2zf5BTbic7np3gSXeFeoHXA9eusGLX4Vhssn8xnJRL`, plus a first 0.01 devnet
   SOL buy, all finalized. Exact preset, addresses, transaction signatures
   and explorer links in `docs/PROOF.md`; machine-readable record in
   `data/demo.json`.
3. **Argos passes its own checks; the median launch does not.** The demo
   preset (50% → 1% anti-sniper decay over 300 seconds, 100%
   permanent-locked graduation liquidity, DAMM v2 migration, immutable
   metadata) scores **7 pass / 0 warn / 0 red flags**, TERMS CLEAN. A real
   graduated mainnet example from the sample, Fronk (pool
   `5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX`), scores **5 pass / 0
   warn / 1 red flag** — the red flag is 0% permanent-locked liquidity,
   exactly the median behaviour.
4. **Holder reads are bounded and honest.** Holder concentration races two
   retry-free reads in parallel (largest accounts + token-account scan,
   curve vault excluded) inside a 4-second budget, so it never blocks the
   verdict or the share card. Mainnet Fronk reads via the scan: **top 10
   hold 99.99%** of supply across 7 token accounts, shown as info after
   graduation. The devnet demo cannot be read through the public devnet RPC
   (SPL Token accounts are excluded from its secondary indexes and
   largest-account reads are rate-limited), so its case file says "not
   readable", fast, instead of inventing a number. A server-only provider
   RPC (`SOLANA_RPC_URL` / `SOLANA_DEVNET_RPC_URL`, never client-exposed)
   makes both reliable.
5. **Shareable verdicts and creator history.** Every case file generates a
   1200×630 verdict card (`/api/share-card`, also the case page's og:image)
   with stamp, counts and headline terms, plus copy-ready post text. The
   creator section counts every DBC pool whose creator field is that
   wallet, straight from DBC program accounts: the devnet demo creator has
   exactly 1 launch; the sampled mainnet serial creator has 41, all
   graduated, median locked 0%. Aggregates are withheld above 500 pools
   (shared launchpad wallets) rather than estimated, and the screen says
   so.
6. **Compare two launches, ties labelled.** `/compare` stamps both verdicts
   side by side and marks the safer side on eight terms (locked liquidity,
   anti-sniper fee, steady fee, creator share, graduation, metadata
   authority, holder concentration, creator history). The preset — Argos
   devnet vs mainnet Fronk — **ties 3–3 on terms**; Argos is named safer
   only because it carries no red flag against Fronk's one. Compare links
   are shareable (`/compare?a=…&an=devnet&b=…&bn=mainnet`), cross-network
   compares are labelled, and "safer terms" is never presented as a buy
   signal.
7. **Discovery strip, labelled honestly.** Home shows eight launches from
   the first page of Meteora's DBC index with config-terms-only counts. The
   index is not chronological (verified live: `created_at` jumps around,
   some entries are 0), so the strip says "From the DBC index", never
   "latest".
8. **Tests, build, stress, verify.** 35/35 Vitest tests pass, typecheck
   clean, production build passes. A purpose stress run
   (`scripts/stress.ts`, `scripts/phone-walk.ts`, results in
   `docs/STRESS.md`) covers mint vs pool on both networks, wrong-network
   and garbage input, non-DBC and Token-2022 mints, compare edge cases,
   share-card failures, creator bounds and every public route: **43 pass /
   0 fail**, phone and desktop walks clean. `node scripts/verify.mjs`
   recomputes every baseline distribution from the shipped samples and
   cross-checks the docs, no keys and no network.

## How Meteora is used

| Piece | Where | What it does |
| --- | --- | --- |
| DBC program `dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN` | `lib/chain.ts`, `scripts/launch-devnet.ts`, `lib/creator.ts` | Same program ID on mainnet and devnet, per Meteora's DBC developer guide; creator history counts its program accounts by creator field (memcmp at offset 104) |
| `@meteora-ag/dynamic-bonding-curve-sdk@2.0.0` (pinned) | `lib/chain.ts` | `getPool`, `getPoolConfig`, `getPoolByBaseMint` reads for every case file |
| DBC SDK launch flow | `scripts/launch-devnet.ts` | `createConfig2`, `createPool`, `swapQuote2` + `swap2` for the devnet ARGOS launch and first buy |
| DAMM v2 migration terms | `lib/scoring.ts`, `lib/chain.ts` | Migration target, threshold and graduation-liquidity lock split are scored terms in every case file |
| DBC index `dbc.datapi.meteora.ag/pools` | `lib/chain.ts`, `scripts/baseline.ts`, `lib/discover.ts` | Identity lookup (mint to pool), baseline sampling and the discovery strip; scored terms are always read from chain, never from the index |
| Solana RPC (mainnet read-only, devnet) | `lib/chain.ts`, `lib/holders.ts` | Pool/config accounts, reserves, bounded holder reads. Server-only env overrides `SOLANA_RPC_URL` / `SOLANA_DEVNET_RPC_URL` (legacy `SOLANA_MAINNET_RPC` / `SOLANA_DEVNET_RPC` also honoured) |

## Measured

| Measure | Value |
| --- | --- |
| Baseline sample | 99 readable of 100 attempted, from an index of 1,971,881 pools |
| Median permanent-locked graduation liquidity | **0%** (p75 = 100%: launches either lock nothing or everything) |
| Median starting / ending fee | 25 bps / 25 bps (flat, no anti-sniper decay) |
| Creator fee share | Bimodal: median 0%, 75th percentile 100% |
| Graduation threshold (SOL-quoted, n=87) | Median 64.32 SOL |
| Devnet demo verdict | 7 pass / 0 warn / 0 red flags, TERMS CLEAN |
| Mainnet example (Fronk) verdict | 5 pass / 0 warn / 1 red flag, graduated; top 10 hold 99.99% across 7 token accounts |
| Creator history (sampled serial mainnet creator) | 41 launches, 41 graduated, median locked 0% |
| Compare preset (Argos devnet vs Fronk) | Terms tied 3–3, 1 tied, 1 not readable; Argos safer on red flags (0 vs 1) |
| Share card, cold (measured 2026-12-30) | 2.93s devnet / 1.91s Fronk live (was ~32s before the holder-read bound) |
| Case API | ~1.0–1.1s live; hard read budgets: case 30s, creator 25s, discover 15s |
| Tests | 35/35 passing, typecheck and production build clean |
| Purpose stress (`docs/STRESS.md`) | 43 pass / 0 fail; non-DBC mint plain-404 in 1.4–2.3s live |
| No-keys verify | `node scripts/verify.mjs` recomputes all baseline distributions from the 99 shipped samples |

## Verify in 90 seconds (no keys)

```bash
git clone https://github.com/vickman787/argos
cd argos
node scripts/verify.mjs   # recomputes the baseline + doc consistency, offline
npm install
npm test                  # 35/35
npm run build && npm run start
```

Then, live or local: open the home page, click **Try the devnet Argos
launch**, and compare the case file with the pool on Solana Explorer
(devnet):
https://explorer.solana.com/address/CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj?cluster=devnet

Click **See a mainnet example (Fronk)** for a real graduated launch with a
red flag, open **Baseline** for the sample behind every percentile, and
**Compare** for the 3–3 preset. Paste any DBC pool, mint or explorer link
of your own — mainnet is read-only, nothing is signed.

## For the judges

| Question | Answer |
| --- | --- |
| Is it live? | Yes: https://argos.verdiktlabs.site, signed-out, deployment protection off |
| Is the launch real? | Yes, on Solana devnet through DBC: pool, mint, config and first-buy signatures in `docs/PROOF.md`, all checkable on the devnet explorer |
| Is the data real? | Yes. Baseline = 99 mainnet launches read from chain, dataset in `data/`; every case file reads pool/config accounts live. Unreadable fields are labelled, never filled in |
| Where is the demo? | 4:04 narrated video in post 10 of the entry thread: https://x.com/verdiktlabs/status/2138246754558734631 |
| What tier? | Devnet launch (+60): interactive site plus a devnet DBC launch. No mainnet spending, no real funds, by design |
| Entry status | Challenge 5 form submitted 2026-12-30, pending review; KYB under @verdiktlabs submitted 2026-12-30, under review (receipt `db1be30d-d548-41bc-a787-2610da21f193`) |
| Fastest check | `node scripts/verify.mjs` (offline), then the devnet chip on the live home page vs the explorer link above |

## Screens

**Home** — paste a pool, mint or explorer link; devnet demo / mainnet
example chips; "From the DBC index" discovery strip with config-terms
counts.

![Argos home: paste tool, demo chips and discovery strip](docs/screenshot-home-desktop.png)

**Case file** — verdict stamp first, scored terms with baseline percentile
bars, shareable verdict card (copy link / post text / download), creator
history counted on-chain, raw terms, explorer links.

![Argos case file for the devnet launch, TERMS CLEAN stamp](docs/screenshot-case-desktop.png)

**Compare** — two launches side by side, safer-side marker per term with
text and icon (never colour alone), shareable compare link, Argos-vs-Fronk
preset.

![Argos compare: devnet Argos vs mainnet Fronk, terms tied 3-3](docs/screenshot-compare-desktop.png)

**Baseline** — sample method, distributions, dataset download. The median
launch locks 0%; the page shows the whole distribution behind that claim.

![Argos baseline screen: distributions from 99 real launches](docs/screenshot-baseline-desktop.png)

**Method & Proof** — scoring thresholds, honest limits, devnet launch
proof.

![Argos method and proof screen](docs/screenshot-method-desktop.png)

**Share cards** — the same verdict as a 1200×630 image, generated per case
and used as the case page's og:image. Devnet Argos (top of this README)
and mainnet Fronk:

![Argos verdict card for Fronk: RED FLAGS, 0% locked](docs/share-card-fronk.png)

Phone screenshots of every screen are in `docs/` alongside the desktop
ones.

## How it works

```text
paste pool / mint / explorer link
        │
        ▼
lib/address.ts      extract a standalone address; a tx signature can never
                    be sliced into a fake address
        │
        ▼
lib/chain.ts        resolve network in parallel (hinted network wins),
                    DBC SDK getPool / getPoolConfig / getPoolByBaseMint,
                    identity fallback via the DBC index
        │
        ├── lib/holders.ts    holder concentration: two retry-free reads
        │                     raced in a 4s budget, curve vault excluded,
        │                     "not readable" instead of a guess
        ├── lib/creator.ts    creator history: getProgramAccounts memcmp
        │                     on the DBC program, aggregates withheld
        │                     above 500 pools
        ▼
lib/scoring.ts      fixed thresholds + baseline percentiles
                    (data/baseline-a.json + data/baseline-b.json)
        │
        ▼
verdict stamp       TERMS CLEAN / CAUTION / RED FLAGS, counts, percentile
                    bars, share card (/api/share-card), compare (/compare)
```

Design rules that hold everywhere: verdicts use **fixed thresholds**, not
"beat the median" (the median locks nothing, so beating it is a low bar);
percentiles are context, thresholds are judgement. Partial reads are never
presented as complete. Mainnet is read-only; the only transactions Argos
ever sent are its own devnet demo launch. Full method, thresholds and
read routes: `docs/METHOD.md`.

### The devnet demo preset

The safe launch Argos argues for, so the demo passes its own checks
(`data/demo.json`, `scripts/launch-devnet.ts`, `docs/PROOF.md`):

| Term | Value |
| --- | --- |
| Supply | 1,000,000,000 ARGOS, 6 decimals, immutable metadata authority |
| Anti-sniper fee | Exponential decay 50% → 1% over 300 seconds, dynamic fee on |
| Creator fee share | 50% |
| Graduation | DAMM v2 migration, threshold 4.805 SOL quote reserve |
| Graduation liquidity | 50% partner + 50% creator permanent-locked, 0% unlocked — **100% permanent-locked** |
| First buy | 0.01 devnet SOL, finalized |

## Build findings (stress run, 2026-12-30)

Full table in `docs/STRESS.md` (43 pass / 0 fail). Bugs found by racing the
real flows and fixed before entry:

- Pasted explorer/Meteora URLs were rejected. Now the standalone address
  is extracted, with a guard so an 88-character tx signature can never
  yield a fake 44-character address. Regression tests included.
- Non-DBC and wrong-network reads paid both networks sequentially (~8s
  for a Token-2022 mint). Networks now resolve in parallel, the hinted
  network wins, and a cheap devnet account-existence check skips the
  program-wide mint scan for mainnet-only mints. Live plain-404:
  1.4–2.3s.
- Case and creator reads had no hard budget. Now case 30s, creator 25s,
  discover 15s, with plain errors — never a fake "not found". Creator
  history loads separately and never blocks the case rows.
- The cold share card took ~32s because holder reads could hang. Bounded,
  retry-free holder reads brought it to 2.93s devnet / 1.91s Fronk live.
- Copy and compare links were under 40px tap targets; now 40–44px.
  Remaining sub-40px items are inline text links in sentences.
- The DBC index has no creator filter (`query=<creator>` returns 0,
  `creator=` is ignored — verified live), which is why creator history is
  an on-chain program-account count.
- Public RPCs hard-429 `getTokenLargestAccounts` on both networks, and
  public devnet excludes SPL Token from secondary indexes. That pair is
  why the devnet holder field is honestly "not readable" without a
  provider RPC.

## Honest limits

- Argos reads launch terms, not people. Creator history covers this one
  wallet's DBC pools; it cannot see the creator's other wallets, off-chain
  promises, or future demand. TERMS CLEAN is not a buy signal, and the
  site says so wherever a verdict appears.
- The baseline is a cross-section of indexed launches, not a hall of fame
  and not only recent launches. 99 samples set percentiles, not truth.
- Holder concentration can be unreadable through public RPCs and is
  labelled as such when it is; counts never change silently because a
  read failed.
- Creator aggregates are withheld above 500 pools (shared launchpad
  wallets can own hundreds of thousands); the first launches are shown
  and labelled instead of estimated.
- Mainnet is read-only. No mainnet spending, no real funds, no wallet
  connection anywhere in the app.
- The demo token's on-chain metadata URI is empty; its icon and metadata
  JSON ship in `public/` and are not claimed as on-chain. The devnet
  keypair lives outside this repo and is never committed.

## Run yourself

```bash
npm install
npm run dev        # local dev
npm test           # 35/35 Vitest
npm run typecheck
npm run build && npm run start
node scripts/verify.mjs   # offline dataset + docs consistency
```

Optional server-only env (never client-exposed, never commit values):
`SOLANA_RPC_URL` and `SOLANA_DEVNET_RPC_URL` point holder and case reads
at a provider RPC; without them the public RPCs are used and unreadable
fields stay labelled. `npm run baseline` resamples the baseline;
`npm run launch:devnet` is the one-off demo launch script and needs a
funded devnet keypair outside the repo — do not rerun it against the
shipped demo record.

## Repository map

```text
app/            Next.js routes: home, case, compare, baseline, method,
                api/case, api/creator, api/discover, api/baseline,
                api/share-card
components/     Header, Logo (peacock feather), CaseView, CompareView,
                CreatorHistory, ShareVerdict, DiscoverStrip
lib/            address parsing, chain reads, scoring + percentiles,
                holders, creator history, compare, discover, share text
data/           baseline-a.json + baseline-b.json (99-launch sample,
                sharded), demo.json (devnet launch record)
docs/           METHOD.md, PROOF.md, POST.md (entry pack), STRESS.md,
                screenshots + share cards (desktop and phone)
scripts/        verify.mjs (offline checks), baseline.ts (resample),
                launch-devnet.ts (demo launch), stress.ts, phone-walk.ts,
                screenshots.ts
tests/          Vitest suite (35 tests)
```

## Status

Live at https://argos.verdiktlabs.site (Vercel project `argos`, production,
deployment protection off, verified signed-out). Built for Meteora Shipmas
Challenge 5 (Ship It), devnet tier.

- Entry thread (10 posts, demo video in post 10, @MeteoraEco in post 1,
  #Shipmas in post 10): https://x.com/verdiktlabs/status/2138246754558734631
- Challenge 5 form: **submitted 2026-12-30, pending review** ("CHALLENGE 5
  IN — Ship it · +40/60/80 buildpoints, pending review"; no receipt number
  was issued). Entry account is the lab account @verdiktlabs for both the
  post and the builder profile, so points credit the lab profile.
- Know Your Builder: **submitted 2026-12-30, under review**, receipt
  `db1be30d-d548-41bc-a787-2610da21f193`, Telegram connected for status
  updates.
- Reward pool: none announced. The official page says prizes are
  announced in January 2027; buildpoints roll into future leaderboard and
  prize initiatives. Argos's devnet tier is +60, with a possible +20 best
  post on Challenge 5.
- Entry pack with exact post texts and form fields: `docs/POST.md`.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Verdikt Labs.
