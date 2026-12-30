import type { CaseFields } from "./types";

/**
 * Holder concentration read, bounded and retry-free.
 *
 * Evidence (measured 2026-12-30): public Solana RPCs hard-429
 * getTokenLargestAccounts on both networks, and the devnet public RPC
 * excludes the Token program from secondary indexes, so a getProgramAccounts
 * token-account scan fails there too. The old code retried the 429 call
 * three times with backoff (plus web3.js internal retries), which made a
 * cold case/card take ~32s. This reader instead races, in parallel and
 * with raw fetch (no client retries):
 *   1. getTokenLargestAccounts (works on provider RPCs; occasionally public)
 *   2. getProgramAccounts scan of the mint's token program, amount field
 *      only (dataSlice offset 64, 8 bytes) — fast where the index exists
 * First success wins; the whole read has a hard budget, after which the
 * case honestly says "not readable" instead of blocking the verdict.
 */

export type HolderSource = "largest-accounts" | "token-account-scan";

export type HolderFields = Pick<
  CaseFields,
  | "top1HolderPercentage"
  | "top5HolderPercentage"
  | "top10HolderPercentage"
  | "holderAccountsSampled"
  | "holderSource"
>;

export const EMPTY_HOLDERS: HolderFields = {
  top1HolderPercentage: null,
  top5HolderPercentage: null,
  top10HolderPercentage: null,
  holderAccountsSampled: null,
  holderSource: null,
};

export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

/** Pure concentration math: shares of total supply, vault already excluded by caller. */
export function concentrationFromAmounts(
  amountsUi: number[],
  totalUi: number,
  sampled: number,
  source: HolderSource,
): HolderFields {
  const clean = amountsUi.filter((x) => Number.isFinite(x) && x >= 0);
  if (!clean.length || !totalUi) return EMPTY_HOLDERS;
  const sorted = [...clean].sort((a, b) => b - a);
  const share = (n: number) =>
    (sorted.slice(0, n).reduce((s, x) => s + x, 0) / totalUi) * 100;
  return {
    top1HolderPercentage: share(1),
    top5HolderPercentage: share(5),
    top10HolderPercentage: share(10),
    holderAccountsSampled: sampled,
    holderSource: source,
  };
}

type FetchFn = typeof fetch;

/** One raw JSON-RPC call, hard timeout, no retries. Throws on HTTP/RPC error. */
export async function rpcCall<T>(
  rpcUrl: string,
  method: string,
  params: unknown[],
  timeoutMs: number,
  fetchFn: FetchFn = fetch,
): Promise<T> {
  const res = await fetchFn(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(Math.max(1, timeoutMs)),
  });
  if (!res.ok) throw new Error(`${method} HTTP ${res.status}`);
  const json = (await res.json()) as { result?: T; error?: { message?: string } };
  if (json.error) throw new Error(`${method}: ${json.error.message ?? "RPC error"}`);
  if (json.result === undefined) throw new Error(`${method}: empty result`);
  return json.result;
}

interface SupplyResult {
  value: { uiAmount: number | null; decimals: number };
}
interface LargestResult {
  value: { address: string; uiAmount: number | null }[];
}
interface MintInfoResult {
  value: { owner: string } | null;
}
type ProgramAccountsResult = {
  pubkey: string;
  account: { data: [string, string] };
}[];

export interface HolderReadOptions {
  rpcUrl: string;
  mint: string;
  /** Token accounts to exclude (bonding-curve base vault holding unsold supply). */
  exclude: string[];
  /** Hard budget for the whole read. Default 4000ms. */
  budgetMs?: number;
  fetchFn?: FetchFn;
}

// Separate holder cache: successes 5 min, failures 60s (retry sooner without
// hammering a rate-limited endpoint). Concurrent reads share one promise.
const holderCache = new Map<string, { at: number; ttl: number; body: Promise<HolderFields> }>();

export function readHolderConcentration(opts: HolderReadOptions): Promise<HolderFields> {
  const key = `${opts.rpcUrl}|${opts.mint}|${opts.exclude.join(",")}`;
  const hit = holderCache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.body;
  const body = readHolderUncached(opts).then((result) => {
    const entry = holderCache.get(key);
    if (entry && entry.body === body) {
      entry.ttl = result.holderSource ? 300_000 : 60_000;
    }
    return result;
  });
  holderCache.set(key, { at: Date.now(), ttl: 300_000, body });
  return body;
}

async function readHolderUncached(opts: HolderReadOptions): Promise<HolderFields> {
  const { rpcUrl, mint, exclude } = opts;
  const budgetMs = opts.budgetMs ?? 4000;
  const fetchFn = opts.fetchFn ?? fetch;
  const deadline = Date.now() + budgetMs;
  const remaining = () => deadline - Date.now();

  try {
    const [supply, mintInfo] = await Promise.all([
      rpcCall<SupplyResult>(rpcUrl, "getTokenSupply", [mint, { commitment: "confirmed" }], remaining(), fetchFn),
      rpcCall<MintInfoResult>(
        rpcUrl,
        "getAccountInfo",
        [mint, { commitment: "confirmed", encoding: "base64", dataSlice: { offset: 0, length: 0 } }],
        remaining(),
        fetchFn,
      ).catch(() => null),
    ]);
    const total = supply.value.uiAmount;
    if (!total) return EMPTY_HOLDERS;
    const decimals = supply.value.decimals;
    const programId = mintInfo?.value?.owner;
    if (remaining() <= 0) return EMPTY_HOLDERS;

    const viaLargest = (async (): Promise<HolderFields> => {
      const largest = await rpcCall<LargestResult>(
        rpcUrl,
        "getTokenLargestAccounts",
        [mint, { commitment: "confirmed" }],
        remaining(),
        fetchFn,
      );
      if (!largest.value.length) throw new Error("largest accounts empty");
      const amounts = largest.value
        .filter((a) => !exclude.includes(a.address))
        .map((a) => a.uiAmount ?? 0);
      const result = concentrationFromAmounts(amounts, total, largest.value.length, "largest-accounts");
      if (!result.holderSource) throw new Error("largest accounts unusable");
      return result;
    })();

    const viaScan = (async (): Promise<HolderFields> => {
      if (programId !== TOKEN_PROGRAM && programId !== TOKEN_2022_PROGRAM) {
        throw new Error("mint program unknown");
      }
      const accounts = await rpcCall<ProgramAccountsResult>(
        rpcUrl,
        "getProgramAccounts",
        [
          programId,
          {
            commitment: "confirmed",
            encoding: "base64",
            dataSlice: { offset: 64, length: 8 },
            filters: [{ memcmp: { offset: 0, bytes: mint } }],
          },
        ],
        remaining(),
        fetchFn,
      );
      if (!accounts.length) throw new Error("token-account scan empty");
      const amounts: number[] = [];
      for (const account of accounts) {
        if (exclude.includes(account.pubkey)) continue;
        const raw = Buffer.from(account.account.data[0], "base64").readBigUInt64LE(0);
        amounts.push(Number(raw) / 10 ** decimals);
      }
      const result = concentrationFromAmounts(amounts, total, accounts.length, "token-account-scan");
      if (!result.holderSource) throw new Error("token-account scan unusable");
      return result;
    })();

    // First success wins; both failing (429 / index excluded / timeout)
    // resolves to the honest empty state within the budget.
    return await Promise.any([viaLargest, viaScan]).catch(() => EMPTY_HOLDERS);
  } catch {
    return EMPTY_HOLDERS;
  }
}
