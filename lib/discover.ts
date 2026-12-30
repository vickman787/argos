import { Connection, PublicKey } from "@solana/web3.js";
import { DynamicBondingCurveClient } from "@meteora-ag/dynamic-bonding-curve-sdk";
import { RPC_URLS, extractFields } from "./chain";
import { buildFindings, summarize } from "./scoring";
import { baseline } from "./baseline";

export interface DiscoverLaunch {
  poolAddress: string;
  tokenName: string;
  tokenSymbol: string;
  creator: string;
  /** Config-terms-only counts: holder concentration and curve progress excluded. */
  summary: { pass: number; warn: number; fail: number };
  permanentLockedLiquidityPercentage: number | null;
}

export interface DiscoverResult {
  launches: DiscoverLaunch[];
  /** Total pools in the DBC index at read time. */
  indexTotal: number | null;
  readAt: string;
}

/**
 * A strip of launches from the first page of Meteora's DBC index.
 * The index is NOT chronological (verified live 2026-12-30: created_at
 * values on page 1 jump around and some are 0), so this is labelled
 * "From the DBC index", never "latest" or "recent".
 */
export async function fetchDiscover(limit = 8): Promise<DiscoverResult> {
  const res = await fetch(
    `https://dbc.datapi.meteora.ag/pools?page=1&page_size=${limit}`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (!res.ok) throw new Error(`DBC index ${res.status}`);
  const json = (await res.json()) as {
    total?: number;
    data?: {
      address: string;
      token_x: { name: string; symbol: string };
      token_y: { symbol: string; decimals: number };
      creator: string;
      pool_config_address: string;
    }[];
  };
  const rows = json.data ?? [];
  const connection = new Connection(RPC_URLS.mainnet, "confirmed");
  const client = new DynamicBondingCurveClient(connection, "confirmed");
  const configCache = new Map<string, Promise<unknown>>();
  const getConfig = (address: string) => {
    if (!configCache.has(address)) {
      configCache.set(
        address,
        client.state.getPoolConfig(new PublicKey(address)).catch(() => null),
      );
    }
    return configCache.get(address)!;
  };
  const launches = (
    await Promise.all(
      rows.map(async (row): Promise<DiscoverLaunch | null> => {
        const config = await getConfig(row.pool_config_address);
        if (!config) return null;
        const fields = extractFields(null, config, row.token_y.decimals, row.token_y.symbol);
        const findings = buildFindings(fields, baseline).filter(
          (f) => f.id !== "holders" && f.id !== "progress",
        );
        const { pass, warn, fail } = summarize(findings);
        return {
          poolAddress: row.address,
          tokenName: row.token_x.name,
          tokenSymbol: row.token_x.symbol,
          creator: row.creator,
          summary: { pass, warn, fail },
          permanentLockedLiquidityPercentage: fields.permanentLockedLiquidityPercentage,
        };
      }),
    )
  ).filter((l): l is DiscoverLaunch => l !== null);
  return { launches, indexTotal: json.total ?? null, readAt: new Date().toISOString() };
}
