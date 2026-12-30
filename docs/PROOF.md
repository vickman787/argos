# Argos — devnet launch proof

Argos was built for Meteora Shipmas, Challenge 5 (Ship It), devnet tier. The demo
token below was launched on **Solana devnet** through Meteora's Dynamic Bonding
Curve (DBC). Devnet only: no mainnet transaction was made, no real funds moved,
and the token has no value.

## The launch

- Token name: **Argos**
- Symbol: **ARGOS**
- Network: Solana devnet
- DBC program: `dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN` (same program ID on
  mainnet and devnet, per Meteora's DBC developer guide)
- SDK: `@meteora-ag/dynamic-bonding-curve-sdk@2.0.0` (pinned; 3.x moved to
  `@solana/kit`, the docs and examples describe the 2.0.0 web3.js/Anchor API)
- Launched: 2026-12-30 (recorded 06:38 UTC after the first buy)

| Item | Address / signature |
| --- | --- |
| Config | `3FyY8vAeagTxobzKifZTFyU4jGNgufQ8WkF16NRkWkng` |
| Token mint | `8t2zf5BTbic7np3gSXeFeoHXA9eusGLX4Vhssn8xnJRL` |
| Pool | `CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj` |
| Creator / payer / fee claimer / leftover receiver | `66z5w1tzcjCGRXipHFWqr8BSUfUmZvHA27WbaZzJXkug` (one fresh devnet wallet held every role) |

Explorer links (devnet):

- Pool: https://explorer.solana.com/address/CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj?cluster=devnet
- Mint: https://explorer.solana.com/address/8t2zf5BTbic7np3gSXeFeoHXA9eusGLX4Vhssn8xnJRL?cluster=devnet
- Create config tx: https://explorer.solana.com/tx/2w8zjziJwegBhjtgPApd4RpTYHn4YxRQWFxt6z3yQbmeA2P6MZsJA67dZfr7i87TAyVYELeKmAjvCcWR2nUGLpbj?cluster=devnet
- Create pool tx: https://explorer.solana.com/tx/3kj4AYS3Qd7Q712i8jCeu82cWeXp1rPeTitjssaYzNqqCWw42BkjPYujnqRdRwXgPDMdVBdqfoNvwyS2gwn2i7jL?cluster=devnet
- First buy tx (0.01 devnet SOL): https://explorer.solana.com/tx/4Gv1634xHHFx2Ktsy7CLe2ZqtBrpzA7epzgG3vmLU7cnduhV2uxMiWJtzT9jES1jJrJXkERDN5MozXUuLnKyjFJX?cluster=devnet

## Exact preset

The preset is the "safe launch" Argos argues for, so the demo passes its own
checks. Values are stored in `data/demo.json` and set in
`scripts/launch-devnet.ts`.

| Term | Value |
| --- | --- |
| Total supply | 1,000,000,000 ARGOS, 6 decimals, SPL token |
| Leftover | 0 |
| Token update authority | Immutable |
| Quote token | Wrapped SOL |
| Curve | `buildCurveWithMarketCap`: initial market cap 2 SOL, migration market cap 20 SOL |
| Graduation threshold (from curve) | 4.805061467 SOL quote reserve |
| Anti-sniper fee scheduler | Exponential, 5000 bps (50%) decaying to 100 bps (1%), 60 periods over 300 seconds |
| Dynamic fee | Enabled |
| Collect fee mode | Quote token |
| Creator trading-fee share | 50% |
| Pool creation fee | 0.001 SOL |
| Migration target | DAMM v2, migration fee option FixedBps25, migration fee 0/0 |
| Graduation liquidity | 50% partner permanent-locked + 50% creator permanent-locked, 0% unlocked — 100% permanent locked |
| Locked vesting | None (all zero) |
| Activation | Timestamp |
| First buy | 0.01 devnet SOL exact-in via `swapQuote2` + `swap2`, immediately after pool creation, so it paid near the 50% anti-sniper starting fee. Quote expected out 2,494,387.545894 ARGOS, minimum out 2,369,668.168599 ARGOS at 500 bps slippage. Quote reserve after the buy read 0.005 SOL, graduation progress about 0.1%. |

Argos run on its own demo: **7 pass / 0 warn / 0 red flags**, stamp TERMS
CLEAN. Anti-sniper 50% to 1% (92nd percentile of the baseline), steady fee 1%
(74th), dynamic fee enabled, creator share 50% (59th), permanent locked 100%
(84th), DAMM v2 target (threshold 14th percentile), immutable metadata. Holder
concentration shows "not readable" — see limits in `docs/METHOD.md`.

## How it was funded and sent

- A fresh devnet keypair was generated for this launch. The keypair and launch
  state live **outside this repo** and are never committed.
- Solana's public devnet RPC faucet is closed (`requestAirdrop` returns HTTP
  410), so the payer was funded with 0.1 devnet SOL from the agent faucet
  documented by Solana. Balance after config rent was 0.0969618 devnet SOL;
  after pool creation and the first buy, 0.0698286 devnet SOL.
- Each transaction was simulated before sending (config 33,031 units, pool
  109,504 units, buy 64,992 units). Websocket confirmation was unreliable in
  the build environment, so the launch script sends raw transactions and polls
  signature status over HTTP with fresh-blockhash retries. The config
  transaction first looked expired; an on-chain check showed it had landed
  finalized, and its signature was recorded rather than resent.
- On-chain metadata URI was passed as an empty string and accepted. The token
  icon (feather-eye crop) and metadata JSON ship in this repo at
  `public/argos-token.svg` and `public/token.json`; they are not claimed as
  the on-chain URI.

## Verify it yourself (90 seconds, no keys)

1. Open the pool explorer link above and confirm the mint, config and creator.
2. Open the three transaction links and confirm they are finalized on devnet.
3. Run the site (`npm install && npm run build && npm run start`), open the
   home page, and click "Try the devnet Argos launch". The case file is read
   live from devnet RPC, not from stored numbers.
4. Compare any number on the case file with the config account on the explorer.
