#!/usr/bin/env node
// Argos no-keys verification: rechecks the shipped baseline dataset numbers
// and cross-document consistency. No network, no keys, no wallet.
// Run: node scripts/verify.mjs
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));

let pass = 0;
const failures = [];
function check(name, ok, detail = "") {
  if (ok) pass += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// --- Baseline dataset -------------------------------------------------------
const a = json("data/baseline-a.json");
const b = json("data/baseline-b.json");
const samples = [...a.samples, ...b.samples];

check("baseline shards merge to readable count", samples.length === a.readable, `${samples.length} vs ${a.readable}`);
check("readable is 99 of 100 attempted", a.readable === 99 && a.attempted === 100);
check("index total recorded", a.indexTotalPools === 1971881, String(a.indexTotalPools));
check("sample pools are unique", new Set(samples.map((s) => s.pool)).size === samples.length);
check("every sample has config and mint", samples.every((s) => s.config && s.baseMint));

// Same nearest-rank method as lib/scoring.ts distribution(), which produced
// the stored distributions in scripts/baseline.ts.
function distribution(values) {
  const s = [...values].sort((x, y) => x - y);
  const at = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))];
  return { n: s.length, min: s[0], p25: at(0.25), median: at(0.5), p75: at(0.75), max: s[s.length - 1] };
}

const distFields = {
  startingFeeBps: (s) => s.fields.startingFeeBps,
  endingFeeBps: (s) => s.fields.endingFeeBps,
  creatorTradingFeePercentage: (s) => s.fields.creatorTradingFeePercentage,
  permanentLockedLiquidityPercentage: (s) => s.fields.permanentLockedLiquidityPercentage,
  unlockedLiquidityPercentage: (s) => s.fields.unlockedLiquidityPercentage,
  migrationQuoteThreshold: (s) =>
    s.fields.quoteSymbol === "SOL" ? s.fields.migrationQuoteThreshold : null,
  poolCreationFeeSol: (s) => s.fields.poolCreationFeeSol,
};
for (const [field, get] of Object.entries(distFields)) {
  const stored = a.distributions[field];
  const values = samples.map(get).filter((v) => typeof v === "number");
  const recomputed = distribution(values);
  check(`${field}: n matches`, recomputed.n === stored.n, `${recomputed.n} vs ${stored.n}`);
  for (const stat of ["min", "p25", "median", "p75", "max"]) {
    check(
      `${field}: ${stat} recomputes`,
      near(recomputed[stat], stored[stat], 1e-6),
      `${recomputed[stat]} vs stored ${stored[stat]}`,
    );
  }
}
check("median permanent locked liquidity is 0%", a.distributions.permanentLockedLiquidityPercentage.median === 0);
check("median starting fee is flat 25 bps", a.distributions.startingFeeBps.median === 25);
check("median ending fee is flat 25 bps", a.distributions.endingFeeBps.median === 25);
check(
  "example is the Fronk pool in the sample",
  a.example.pool === "5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX" &&
    samples.some((s) => s.pool === a.example.pool),
);

// --- Demo launch record -----------------------------------------------------
const demo = json("data/demo.json");
check("demo network is devnet", demo.network === "devnet");
check("demo pool address", demo.pool === "CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj");
check("demo mint address", demo.mint === "8t2zf5BTbic7np3gSXeFeoHXA9eusGLX4Vhssn8xnJRL");
check("demo config address", demo.config === "3FyY8vAeagTxobzKifZTFyU4jGNgufQ8WkF16NRkWkng");
check("demo preset locks 100% permanently", demo.preset.liquidity.partnerPermanentLocked + demo.preset.liquidity.creatorPermanentLocked === 100);
check("demo anti-sniper decays 50% to 1%", demo.preset.feeScheduler.startingFeeBps === 5000 && demo.preset.feeScheduler.endingFeeBps === 100);
check("demo first buy is 0.01 devnet SOL", demo.buyQuote.amountInSol === 0.01);

// --- Cross-document consistency ---------------------------------------------
const readme = read("README.md");
const proof = read("docs/PROOF.md");
const post = read("docs/POST.md");
const method = read("docs/METHOD.md");
for (const [label, doc] of [["README", readme], ["PROOF", proof], ["POST", post]]) {
  check(`${label} carries the devnet pool`, doc.includes(demo.pool));
  check(`${label} carries the devnet mint`, doc.includes(demo.mint));
}
check("README carries the DBC config", readme.includes(demo.config));
check("README carries the entry thread", readme.includes("https://x.com/verdiktlabs/status/2138246754558734631"));
check("README carries the KYB receipt", readme.includes("db1be30d-d548-41bc-a787-2610da21f193"));
check("README states submission pending review", /submitted/i.test(readme) && /pending review/i.test(readme));
check("README has no stale pending-approval status", !readme.includes("pending approval"));
for (const [label, doc] of [["README", readme], ["POST", post], ["METHOD", method]]) {
  check(`${label} never calls 99.99% a top holder`, !/top holder[^.\n]*99\.99/.test(doc));
}
check("README says top 10 hold 99.99%", readme.includes("top 10 hold 99.99%"));
check("README claims no YouTube link", !readme.includes("youtube.com") && !readme.includes("youtu.be"));

// --- Shipped assets -----------------------------------------------------------
for (const img of [
  "docs/share-card-devnet.png",
  "docs/share-card-fronk.png",
  "docs/screenshot-home-desktop.png",
  "docs/screenshot-case-desktop.png",
  "docs/screenshot-compare-desktop.png",
  "docs/screenshot-baseline-desktop.png",
  "docs/screenshot-method-desktop.png",
]) {
  check(`${img} exists`, existsSync(join(root, img)));
  check(`README embeds ${img}`, readme.includes(img));
}
check("LICENSE exists", existsSync(join(root, "LICENSE")));

const total = pass + failures.length;
if (failures.length) {
  console.error(`FAIL ${failures.length}/${total}`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`Argos verify: ${pass}/${total} checks pass (baseline recomputed from ${samples.length} samples, no keys, no network).`);
