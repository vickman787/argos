import { Connection, PublicKey } from "@solana/web3.js";
import { NATIVE_MINT } from "@solana/spl-token";
import BN from "bn.js";
import {
  DynamicBondingCurveClient,
  calculateFeeSchedulerEndingBaseFeeBps,
  feeNumeratorToBps,
} from "@meteora-ag/dynamic-bonding-curve-sdk";
import type { Baseline, CaseFields, CaseFile, Network } from "./types";
import { buildFindings, summarize } from "./scoring";
import { readHolderConcentration } from "./holders";

// Server-only RPC overrides (never NEXT_PUBLIC_*; keys stay off the client).
// A provider RPC (e.g. an unrestricted Helius key) makes holder reads
// reliable; public endpoints hard-429 getTokenLargestAccounts.
export const RPC_URLS: Record<Network, string> = {
  mainnet:
    process.env.SOLANA_RPC_URL ||
    process.env.SOLANA_MAINNET_RPC ||
    "https://api.mainnet-beta.solana.com",
  devnet:
    process.env.SOLANA_DEVNET_RPC_URL ||
    process.env.SOLANA_DEVNET_RPC ||
    "https://api.devnet.solana.com",
};

export const HAS_CUSTOM_RPC: Record<Network, boolean> = {
  mainnet: Boolean(process.env.SOLANA_RPC_URL || process.env.SOLANA_MAINNET_RPC),
  devnet: Boolean(process.env.SOLANA_DEVNET_RPC_URL || process.env.SOLANA_DEVNET_RPC),
};

const bnNum = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  if (BN.isBN(v)) return Number(v.toString(10));
  if (typeof v === "number") return v;
  const n = Number(String(v));
  return Number.isFinite(n) ? n : null;
};

const BASE_FEE_MODES = ["FeeSchedulerLinear", "FeeSchedulerExponential", "RateLimiter"];
const TOKEN_AUTHORITY = [
  "CreatorUpdateAuthority",
  "Immutable",
  "PartnerUpdateAuthority",
  "CreatorUpdateAndMintAuthority",
  "PartnerUpdateAndMintAuthority",
];

interface DatapiPool {
  address: string;
  token_x: { address: string; name: string; symbol: string; decimals: number };
  token_y: { address: string; name: string; symbol: string; decimals: number };
  creator: string;
  pool_config_address: string;
  created_at: number;
}

/** Meteora's DBC index (mainnet). Identity fields only: names, mints, creator, config. Verified live 2026-12-30. */
export async function datapiLookup(query: string): Promise<DatapiPool | null> {
  try {
    const res = await fetch(
      `https://dbc.datapi.meteora.ag/pools?page=1&page_size=5&query=${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(10000) },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: DatapiPool[] };
    return json.data?.find((d) => d.address === query || d.token_x.address === query) ?? null;
  } catch {
    return null;
  }
}

/** Extract the scored fields from a pool + config account pair. Shared by the site, baseline sampler and tests. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractFields(poolState: any, config: any, quoteDecimals: number, quoteSymbol: string | null): CaseFields {
  const baseFee = config?.poolFees?.baseFee ?? {};
  const cliff = baseFee.cliffFeeNumerator;
  const startingFeeBps = cliff !== undefined && cliff !== null ? feeNumeratorToBps(BN.isBN(cliff) ? cliff : new BN(String(cliff))) : null;
  const periods = bnNum(baseFee.firstFactor);
  const periodFrequency = bnNum(baseFee.secondFactor);
  const reduction = bnNum(baseFee.thirdFactor);
  const mode = bnNum(baseFee.baseFeeMode);
  let endingFeeBps: number | null = startingFeeBps;
  if (periods && periods > 0 && cliff !== undefined && periodFrequency !== null && reduction !== null && mode !== null) {
    try {
      endingFeeBps = calculateFeeSchedulerEndingBaseFeeBps(
        BN.isBN(cliff) ? cliff.toNumber() : Number(String(cliff)),
        periods,
        periodFrequency,
        reduction,
        mode,
      );
    } catch {
      endingFeeBps = null;
    }
  }
  const partnerLocked = bnNum(config?.partnerPermanentLockedLiquidityPercentage);
  const creatorLocked = bnNum(config?.creatorPermanentLockedLiquidityPercentage);
  const partnerUnlocked = bnNum(config?.partnerLiquidityPercentage);
  const creatorUnlocked = bnNum(config?.creatorLiquidityPercentage);
  const thresholdRaw = bnNum(config?.migrationQuoteThreshold);
  const quoteReserveRaw = bnNum(poolState?.quoteReserve);
  const scale = 10 ** quoteDecimals;
  const threshold = thresholdRaw === null ? null : thresholdRaw / scale;
  const quoteReserve = quoteReserveRaw === null ? null : quoteReserveRaw / scale;
  const poolCreationFeeRaw = bnNum(config?.poolCreationFee);

  return {
    startingFeeBps,
    endingFeeBps,
    feeSchedulerMode: mode === null ? null : (BASE_FEE_MODES[mode] ?? `mode ${mode}`),
    feeSchedulerPeriods: periods,
    feeSchedulerDuration: periods !== null && periodFrequency !== null ? periods * periodFrequency : null,
    feeSchedulerUnit: bnNum(config?.activationType) === 0 ? "slots" : "seconds",
    dynamicFeeEnabled:
      config?.poolFees?.dynamicFee?.initialized === undefined ? null : Boolean(config.poolFees.dynamicFee.initialized),
    creatorTradingFeePercentage: bnNum(config?.creatorTradingFeePercentage),
    collectFeeMode: bnNum(config?.collectFeeMode) === 0 ? "QuoteToken" : bnNum(config?.collectFeeMode) === 1 ? "OutputToken" : null,
    migrationTarget:
      bnNum(config?.migrationOption) === 1 ? "DAMM v2" : bnNum(config?.migrationOption) === 0 ? "DAMM v1 (deprecated)" : null,
    migrationQuoteThreshold: threshold,
    quoteSymbol,
    permanentLockedLiquidityPercentage:
      partnerLocked === null || creatorLocked === null ? null : partnerLocked + creatorLocked,
    unlockedLiquidityPercentage:
      partnerUnlocked === null || creatorUnlocked === null ? null : partnerUnlocked + creatorUnlocked,
    partnerLiquidityPercentage: partnerUnlocked,
    creatorLiquidityPercentage: creatorUnlocked,
    partnerPermanentLockedLiquidityPercentage: partnerLocked,
    creatorPermanentLockedLiquidityPercentage: creatorLocked,
    migrationFeePercentage: bnNum(config?.migrationFeePercentage),
    creatorMigrationFeePercentage: bnNum(config?.creatorMigrationFeePercentage),
    poolCreationFeeSol: poolCreationFeeRaw === null ? null : poolCreationFeeRaw / 1e9,
    tokenUpdateAuthority:
      bnNum(config?.tokenUpdateAuthority) === null
        ? null
        : (TOKEN_AUTHORITY[bnNum(config.tokenUpdateAuthority) as number] ?? `option ${config.tokenUpdateAuthority}`),
    graduationProgress:
      threshold && quoteReserve !== null ? Math.min(1, quoteReserve / threshold) : null,
    quoteReserve,
    isMigrated: poolState?.isMigrated === undefined ? null : Boolean(poolState.isMigrated),
    top1HolderPercentage: null,
    top5HolderPercentage: null,
    top10HolderPercentage: null,
    holderAccountsSampled: null,
    holderSource: null,
  };
}

async function buildCase(
  network: Network,
  poolAddress: string,
  inputKind: "pool" | "mint",
  baseline: Baseline | null,
  knownToken?: { name: string; symbol: string } | null,
): Promise<CaseFile | null> {
  const connection = new Connection(RPC_URLS[network], "confirmed");
  const client = new DynamicBondingCurveClient(connection, "confirmed");
  const pool = await client.state.getPool(new PublicKey(poolAddress)).catch(() => null);
  if (!pool?.poolState) return null;
  const ps = pool.poolState;
  const configAddress = ps.config.toBase58();
  // Holder read runs in parallel with config/name reads, hard-budgeted so it
  // can never block the verdict or the share card (see lib/holders.ts).
  const holderPromise = readHolderConcentration({
    rpcUrl: RPC_URLS[network],
    mint: ps.baseMint.toBase58(),
    exclude: [ps.baseVault.toBase58()],
    budgetMs: HAS_CUSTOM_RPC[network] ? 6000 : 4000,
  });
  const config = await client.state.getPoolConfig(new PublicKey(configAddress)).catch(() => null);
  if (!config) return null;

  const quoteMint: PublicKey = config.quoteMint;
  const isSol = quoteMint.equals(NATIVE_MINT);
  let quoteDecimals = isSol ? 9 : 6;
  let quoteSymbol: string | null = isSol ? "SOL" : null;
  if (!isSol) {
    try {
      const supply = await connection.getTokenSupply(quoteMint, "confirmed");
      quoteDecimals = supply.value.decimals;
    } catch {
      /* keep default, threshold labelled with unknown symbol */
    }
  }

  let tokenName = knownToken?.name ?? null;
  let tokenSymbol = knownToken?.symbol ?? null;
  if (network === "mainnet" && !tokenName) {
    const indexed = await datapiLookup(poolAddress);
    if (indexed) {
      tokenName = indexed.token_x.name;
      tokenSymbol = indexed.token_x.symbol;
      if (!quoteSymbol) quoteSymbol = indexed.token_y.symbol;
    }
  }

  const fields = extractFields(ps, config, quoteDecimals, quoteSymbol);
  Object.assign(fields, await holderPromise);
  const findings = buildFindings(fields, baseline);
  const cluster = network === "devnet" ? "?cluster=devnet" : "";
  return {
    network,
    inputKind,
    poolAddress,
    configAddress,
    baseMint: ps.baseMint.toBase58(),
    quoteMint: quoteMint.toBase58(),
    creator: ps.creator.toBase58(),
    feeClaimer: config.feeClaimer?.toBase58() ?? null,
    leftoverReceiver: config.leftoverReceiver?.toBase58() ?? null,
    tokenName,
    tokenSymbol,
    fields,
    findings,
    summary: summarize(findings),
    baseline: baseline
      ? { n: baseline.readable, sampledAt: baseline.sampledAt, method: baseline.method }
      : null,
    readAt: new Date().toISOString(),
    explorerPoolUrl: `https://explorer.solana.com/address/${poolAddress}${cluster}`,
    explorerMintUrl: `https://explorer.solana.com/address/${ps.baseMint.toBase58()}${cluster}`,
  };
}

async function fetchCaseOnNetwork(
  network: Network,
  address: string,
  baseline: Baseline | null,
  knownToken?: { name: string; symbol: string } | null,
): Promise<CaseFile | null> {
  const direct = await buildCase(network, address, "pool", baseline, knownToken).catch(() => null);
  if (direct) return direct;
  if (network === "mainnet") {
    const indexed = await datapiLookup(address);
    if (indexed && indexed.token_x.address === address) {
      return buildCase("mainnet", indexed.address, "mint", baseline, knownToken).catch(() => null);
    }
    return null;
  }
  const connection = new Connection(RPC_URLS.devnet, "confirmed");
  // Cheap existence check first: getPoolByBaseMint is a program-wide scan,
  // and a mainnet-only mint (USDC, PYUSD…) has no devnet account at all.
  const account = await connection.getAccountInfo(new PublicKey(address), "confirmed").catch(() => null);
  if (!account) return null;
  const client = new DynamicBondingCurveClient(connection, "confirmed");
  const found = await client.state.getPoolByBaseMint(new PublicKey(address)).catch(() => null);
  if (!found) return null;
  return buildCase("devnet", found.publicKey.toBase58(), "mint", baseline, knownToken).catch(() => null);
}

/** Thrown when chain reads exceed the hard budget; routes turn it into a plain 502. */
export class CaseTimeoutError extends Error {}

/**
 * Resolve a pasted address to a case file. Both networks are read in
 * parallel (pool address first, then token mint, per network); the hinted
 * network wins if both somehow resolve. Wrong-network pastes and non-DBC
 * tokens therefore cost one network's latency, not two. Hard 30s budget.
 */
export async function fetchCase(
  address: string,
  hint: Network | null,
  baseline: Baseline | null,
  knownToken?: { name: string; symbol: string } | null,
): Promise<CaseFile | null> {
  const preferred: Network = hint === "devnet" ? "devnet" : "mainnet";
  const other: Network = preferred === "devnet" ? "mainnet" : "devnet";
  const work = (async () => {
    const [first, second] = await Promise.all([
      fetchCaseOnNetwork(preferred, address, baseline, knownToken),
      fetchCaseOnNetwork(other, address, baseline, knownToken),
    ]);
    return first ?? second;
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const budget = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new CaseTimeoutError("case read timed out")), 30_000);
  });
  try {
    return await Promise.race([work, budget]);
  } finally {
    clearTimeout(timer);
  }
}
