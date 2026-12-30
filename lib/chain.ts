import { Connection, PublicKey } from "@solana/web3.js";
import { NATIVE_MINT, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import BN from "bn.js";
import {
  DynamicBondingCurveClient,
  calculateFeeSchedulerEndingBaseFeeBps,
  feeNumeratorToBps,
} from "@meteora-ag/dynamic-bonding-curve-sdk";
import type { Baseline, CaseFields, CaseFile, Network } from "./types";
import { buildFindings, summarize } from "./scoring";

export const RPC_URLS: Record<Network, string> = {
  mainnet: process.env.SOLANA_MAINNET_RPC || "https://api.mainnet-beta.solana.com",
  devnet: process.env.SOLANA_DEVNET_RPC || "https://api.devnet.solana.com",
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

async function holderConcentration(
  connection: Connection,
  mint: PublicKey,
  exclude: string[],
): Promise<Pick<CaseFields, "top1HolderPercentage" | "top5HolderPercentage" | "top10HolderPercentage" | "holderAccountsSampled">> {
  const empty = { top1HolderPercentage: null, top5HolderPercentage: null, top10HolderPercentage: null, holderAccountsSampled: null };
  try {
    const supply = await connection.getTokenSupply(mint, "confirmed");
    const total = supply.value.uiAmount;
    if (!total) return empty;
    let amounts: number[] | null = null;
    let sampled = 0;
    try {
      // Public RPCs rate-limit this call hard; retry twice with backoff.
      let largest = null;
      for (let attempt = 0; attempt < 3 && !largest; attempt++) {
        try {
          largest = await connection.getTokenLargestAccounts(mint, "confirmed");
        } catch {
          if (attempt < 2) await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        }
      }
      if (!largest) throw new Error("largest accounts unreadable");
      sampled = largest.value.length;
      amounts = largest.value
        .filter((a) => !exclude.includes(a.address.toBase58()))
        .map((a) => a.uiAmount ?? 0);
    } catch {
      // Public RPCs often reject getTokenLargestAccounts. Fall back to scanning
      // token accounts for this mint, reading only the amount field (offset 64).
      amounts = [];
      for (const programId of [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID]) {
        const accounts = await connection.getProgramAccounts(programId, {
          dataSlice: { offset: 64, length: 8 },
          filters: [{ memcmp: { offset: 0, bytes: mint.toBase58() } }],
        });
        sampled += accounts.length;
        for (const account of accounts) {
          if (exclude.includes(account.pubkey.toBase58())) continue;
          const raw = account.account.data.readBigUInt64LE(0);
          amounts.push(Number(raw) / 10 ** supply.value.decimals);
        }
      }
    }
    if (!amounts.length) return empty;
    amounts.sort((a, b) => b - a);
    const share = (n: number) => (amounts.slice(0, n).reduce((s, x) => s + x, 0) / total) * 100;
    return {
      top1HolderPercentage: share(1),
      top5HolderPercentage: share(5),
      top10HolderPercentage: share(10),
      holderAccountsSampled: sampled,
    };
  } catch {
    return empty;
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
  Object.assign(
    fields,
    await holderConcentration(connection, ps.baseMint, [ps.baseVault.toBase58()]),
  );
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

/**
 * Resolve a pasted address to a case file.
 * Tries the hinted network first, then the other; pool address first, then token mint.
 */
export async function fetchCase(
  address: string,
  hint: Network | null,
  baseline: Baseline | null,
  knownToken?: { name: string; symbol: string } | null,
): Promise<CaseFile | null> {
  const order: Network[] = hint === "devnet" ? ["devnet", "mainnet"] : ["mainnet", "devnet"];
  for (const network of order) {
    const direct = await buildCase(network, address, "pool", baseline, knownToken).catch(() => null);
    if (direct) return direct;
    if (network === "mainnet") {
      const indexed = await datapiLookup(address);
      if (indexed && indexed.token_x.address === address) {
        const viaMint = await buildCase("mainnet", indexed.address, "mint", baseline, knownToken).catch(() => null);
        if (viaMint) return viaMint;
      }
    } else {
      const connection = new Connection(RPC_URLS.devnet, "confirmed");
      const client = new DynamicBondingCurveClient(connection, "confirmed");
      const found = await client.state.getPoolByBaseMint(new PublicKey(address)).catch(() => null);
      if (found) {
        const viaMint = await buildCase("devnet", found.publicKey.toBase58(), "mint", baseline, knownToken).catch(() => null);
        if (viaMint) return viaMint;
      }
    }
  }
  return null;
}
