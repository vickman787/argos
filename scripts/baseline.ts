/**
 * Sample real Meteora DBC launches from Meteora's public DBC index and read each
 * pool + config account from Solana mainnet (read-only). Writes data/baseline-a.json + data/baseline-b.json (shards).
 *
 * Method: systematic sample across the index. The index held ~1.97M pools when
 * checked on 2026-12-30 and its ordering is not chronological, so we take the
 * first entry of every 150th page (page_size 20) for 100 pages spread across
 * the first 15,000 pages, then keep every launch whose pool and config accounts
 * are readable on-chain. Distributions are computed from the kept samples only.
 */
import { writeFileSync } from "node:fs";
import { Connection, PublicKey } from "@solana/web3.js";
import { NATIVE_MINT } from "@solana/spl-token";
import { DynamicBondingCurveClient } from "@meteora-ag/dynamic-bonding-curve-sdk";
import { extractFields } from "../lib/chain";
import { distribution } from "../lib/scoring";
import type { Baseline, BaselineSample, CaseFields } from "../lib/types";

const PAGES = 100;
const PAGE_STEP = 150;
const PAGE_SIZE = 20;

async function main() {
  const connection = new Connection(
    process.env.SOLANA_MAINNET_RPC || "https://api.mainnet-beta.solana.com",
    "confirmed",
  );
  const client = new DynamicBondingCurveClient(connection, "confirmed");

  let indexTotalPools: number | null = null;
  const candidates: { pool: string; symbol: string | null; name: string | null; createdAt: string | null }[] = [];
  for (let i = 0; i < PAGES; i++) {
    const page = 1 + i * PAGE_STEP;
    try {
      const res = await fetch(`https://dbc.datapi.meteora.ag/pools?page=${page}&page_size=${PAGE_SIZE}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        total?: number;
        data?: { address: string; token_x: { symbol: string; name: string }; created_at: number }[];
      };
      if (indexTotalPools === null && json.total) indexTotalPools = json.total;
      const first = json.data?.[0];
      if (first) {
        candidates.push({
          pool: first.address,
          symbol: first.token_x?.symbol ?? null,
          name: first.token_x?.name ?? null,
          createdAt: first.created_at > 0 ? new Date(first.created_at).toISOString() : null,
        });
      }
    } catch {
      /* page skipped, counted in attempted vs readable */
    }
  }
  console.log(`index total pools: ${indexTotalPools}, candidates: ${candidates.length}`);

  const samples: BaselineSample[] = [];
  let example: Baseline["example"] = null;
  const queue = [...candidates];
  async function worker() {
    for (;;) {
      const candidate = queue.shift();
      if (!candidate) return;
      try {
        const pool = await client.state.getPool(new PublicKey(candidate.pool));
        if (!pool?.poolState) continue;
        const config = await client.state.getPoolConfig(pool.poolState.config);
        if (!config) continue;
        const isSol = config.quoteMint.equals(NATIVE_MINT);
        const fields = extractFields(pool.poolState, config, isSol ? 9 : 6, isSol ? "SOL" : null);
        samples.push({
          pool: candidate.pool,
          config: pool.poolState.config.toBase58(),
          baseMint: pool.poolState.baseMint.toBase58(),
          symbol: candidate.symbol,
          createdAt: candidate.createdAt,
          fields,
        });
        // Prefer a readable, SOL-quoted, not-yet-migrated example with some curve progress.
        if (
          !example &&
          isSol &&
          !fields.isMigrated &&
          fields.graduationProgress !== null &&
          fields.graduationProgress > 0.01 &&
          candidate.symbol
        ) {
          example = { pool: candidate.pool, symbol: candidate.symbol, name: candidate.name };
        }
      } catch {
        /* unreadable launch, excluded and counted */
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  if (!example && samples.length) {
    const first = samples.find((s) => s.symbol) ?? samples[0];
    example = { pool: first.pool, symbol: first.symbol, name: null };
  }

  const keys: (keyof CaseFields)[] = [
    "startingFeeBps",
    "endingFeeBps",
    "creatorTradingFeePercentage",
    "permanentLockedLiquidityPercentage",
    "unlockedLiquidityPercentage",
    "migrationQuoteThreshold",
    "poolCreationFeeSol",
  ];
  const distributions: Baseline["distributions"] = {};
  for (const key of keys) {
    const values = samples
      .filter((s) => key !== "migrationQuoteThreshold" || s.fields.quoteSymbol === "SOL")
      .map((s) => s.fields[key])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const d = distribution(values);
    if (d) distributions[key] = d;
  }

  const baseline: Baseline = {
    sampledAt: new Date().toISOString(),
    method:
      `Systematic sample of Meteora's DBC index: first entry of every ${PAGE_STEP}th page ` +
      `(page_size ${PAGE_SIZE}) across ${PAGES} pages, pool and config read from Solana mainnet. ` +
      `Index ordering is not chronological, so this is a cross-section of indexed launches, not only recent ones.`,
    source: "https://dbc.datapi.meteora.ag/pools + Solana mainnet RPC (read-only)",
    indexTotalPools,
    attempted: candidates.length,
    readable: samples.length,
    samples,
    distributions,
    example,
  };
  const half = Math.floor(samples.length / 2);
  const { samples: _all, ...meta } = baseline;
  writeFileSync(new URL("../data/baseline-a.json", import.meta.url), JSON.stringify({ ...meta, samples: samples.slice(0, half) }, null, 1));
  writeFileSync(new URL("../data/baseline-b.json", import.meta.url), JSON.stringify({ samples: samples.slice(half) }, null, 1));
  console.log(`readable samples: ${samples.length}/${candidates.length}`);
  console.log("distributions:", JSON.stringify(distributions, null, 1));
  console.log("example:", example);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
