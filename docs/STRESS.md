# Argos purpose stress test — 2026-12-30

Run with `npx tsx scripts/stress.ts [baseUrl]` (API/page checks, exits 1 on
failure) and `npx tsx scripts/phone-walk.ts [baseUrl]` (phone + desktop walk:
content, refresh, horizontal overflow, tap targets, JS errors, keyboard tab
trail, garbage submit, explorer-URL paste). First run against the live site,
then re-run against the fixed build locally, then live again after deploy.

## Result

- API/page stress: **43 pass / 0 fail** (local fixed build).
- Phone + desktop walk: all 5 screens (home, case, compare, baseline,
  method) render, refresh clean, **0px horizontal overflow**, **0 JS
  errors**, visible 3px focus outline through the tab trail, bottom nav
  present on phone.
- Signed-out routes all 200: `/`, `/case`, `/compare`, `/baseline`,
  `/method`, `/manifest.webmanifest`, `/icon.svg`, `/opengraph-image`,
  `/api/baseline`, `/api/discover`; unknown route 404s cleanly.

## Coverage highlights (timings from the fixed build)

| Scenario | Result |
| --- | --- |
| Devnet pool input | 7/0/0 TERMS CLEAN, ~1.8s cold |
| Devnet mint input | resolves to pool, inputKind=mint |
| Mainnet pool + mint input (Fronk) | 5/0/1, mint resolves to pool |
| Auto network / wrong-network hint, both directions | resolves on the right network |
| Garbage: empty, whitespace, text, tx signature, short, non-base58, injection-shaped | plain 400, no 500 |
| Pasted explorer URL | address extracted, case opens |
| Pasted tx URL | plain 400 — never slices a fake address from a signature |
| Non-DBC mints: USDC, wSOL, PYUSD (Token-2022) | plain 404 in ~0.4s each |
| Compare: preset, same address both sides, one bad side, empty params | renders, per-side errors, no crash |
| Share card: devnet PNG, garbage, non-DBC | PNG / 400 / 404, never 500 |
| Creator history: serial creator (41 launches, 41 graduated) | shown capped at 10, ~4s |
| Creator history: devnet demo (1), unknown wallet (0), garbage | correct / bounded / 400 |
| Discover strip API | 8 launches, index total ~1.97M, cached |

## Bugs found and fixed

1. **Pasted explorer/Meteora URL was rejected.** Buyers paste links, not bare
   addresses. `parseAddress` now extracts a standalone address from a pasted
   URL, with a guard so an 88-char tx signature never yields a 44-char slice
   of itself. Regression tests added.
2. **Non-DBC and wrong-network reads paid both networks sequentially**
   (PYUSD took ~8s live). Both networks now resolve in parallel, hinted
   network wins; PYUSD plain-404s in ~0.4s.
3. **No hard budget on case/creator reads.** A hung RPC could hold a request
   indefinitely, and a shared launchpad creator (200k+ pools) could stall
   creator history. Case reads now cap at 30s (plain 502, never a fake
   "not found"), creator history at 25s, discover at 15s. Creator history
   loads separately, so it never blocks case rows.
4. **Small tap targets.** Copy buttons were 32px, compare "open full case
   file" links 20px. Now 40px / 44px. Remaining sub-40px items are inline
   text links inside sentences.

## Honest limits of this run

- The huge-creator path (>500 pools, aggregates withheld) is covered by unit
  tests and the 25s bound; no live 200k-pool creator address was identified
  to race directly.
- Holder concentration on the devnet demo still reads "not readable" on
  public RPCs (fast, honest, unscored); a provider RPC env var fixes it.
- Discover strip cold read ~4.4s, but it loads after home renders and is
  cached 5 minutes; home itself is static and unaffected. The DBC index is
  not chronological, so the strip is labelled "From the DBC index", never
  "latest".
