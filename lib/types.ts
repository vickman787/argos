export type Network = "mainnet" | "devnet";
export type Verdict = "pass" | "warn" | "fail" | "info";

export interface CaseFields {
  startingFeeBps: number | null;
  endingFeeBps: number | null;
  feeSchedulerMode: string | null;
  feeSchedulerPeriods: number | null;
  feeSchedulerDuration: number | null;
  feeSchedulerUnit: "seconds" | "slots" | null;
  dynamicFeeEnabled: boolean | null;
  creatorTradingFeePercentage: number | null;
  collectFeeMode: string | null;
  migrationTarget: string | null;
  migrationQuoteThreshold: number | null; // in quote token UI units
  quoteSymbol: string | null;
  permanentLockedLiquidityPercentage: number | null;
  unlockedLiquidityPercentage: number | null;
  partnerLiquidityPercentage: number | null;
  creatorLiquidityPercentage: number | null;
  partnerPermanentLockedLiquidityPercentage: number | null;
  creatorPermanentLockedLiquidityPercentage: number | null;
  migrationFeePercentage: number | null;
  creatorMigrationFeePercentage: number | null;
  poolCreationFeeSol: number | null;
  tokenUpdateAuthority: string | null;
  graduationProgress: number | null; // 0..1 quote reserve vs threshold
  quoteReserve: number | null;
  isMigrated: boolean | null;
  top1HolderPercentage: number | null;
  top5HolderPercentage: number | null;
  top10HolderPercentage: number | null;
  holderAccountsSampled: number | null;
  /** How holder concentration was read, or null when not readable. */
  holderSource?: "largest-accounts" | "token-account-scan" | null;
}

export interface Finding {
  id: string;
  label: string;
  value: string;
  verdict: Verdict;
  detail: string;
  /** 0..100 percentile against the baseline sample, when a baseline exists. */
  baselinePercentile: number | null;
  baselineNote: string | null;
}

export interface CaseFile {
  network: Network;
  inputKind: "pool" | "mint";
  poolAddress: string;
  configAddress: string;
  baseMint: string;
  quoteMint: string;
  creator: string;
  feeClaimer: string | null;
  leftoverReceiver: string | null;
  tokenName: string | null;
  tokenSymbol: string | null;
  fields: CaseFields;
  findings: Finding[];
  summary: { pass: number; warn: number; fail: number; headline: string };
  baseline: { n: number; sampledAt: string; method: string } | null;
  readAt: string;
  explorerPoolUrl: string;
  explorerMintUrl: string;
}

export interface BaselineSample {
  pool: string;
  config: string;
  baseMint: string;
  symbol: string | null;
  createdAt: string | null;
  fields: Partial<CaseFields>;
}

export interface Baseline {
  sampledAt: string;
  method: string;
  source: string;
  indexTotalPools: number | null;
  attempted: number;
  readable: number;
  samples: BaselineSample[];
  distributions: Record<string, { n: number; min: number; p25: number; median: number; p75: number; max: number }>;
  example: { pool: string; symbol: string | null; name: string | null } | null;
}
