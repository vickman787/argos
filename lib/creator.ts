import type { Network } from "./types";

export interface CreatorLaunch {
  poolAddress: string;
  baseMint: string | null;
  tokenName: string | null;
  tokenSymbol: string | null;
  isMigrated: boolean | null;
  permanentLockedLiquidityPercentage: number | null;
  summary: { pass: number; warn: number; fail: number } | null;
  isCurrent: boolean;
}

export interface CreatorHistory {
  network: Network;
  creator: string;
  /** Complete on-chain count of DBC pools whose creator field is this wallet. */
  totalFound: number;
  shown: CreatorLaunch[];
  /** Graduated count, or null when the creator has too many pools to count honestly. */
  graduated: number | null;
  /** Median permanent-lock % across all found launches, or null when not computed. */
  medianLockPercentage: number | null;
  medianLockSample: number;
  /** How the shown list was ordered. */
  ordering: "activation-desc" | "index-order";
  method: string;
  readAt: string;
}

export function median(values: number[]): number | null {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!clean.length) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
}

export function creatorSummaryLine(history: CreatorHistory): string {
  const { totalFound, graduated, medianLockPercentage, medianLockSample } = history;
  if (totalFound === 0) return "No DBC launches found for this creator wallet.";
  if (totalFound === 1) return "Only launch found for this creator wallet.";
  const parts = [`${totalFound} launches found for this creator`];
  if (graduated !== null) parts.push(`${graduated} graduated`);
  if (medianLockPercentage !== null) {
    parts.push(
      `median liquidity locked ${medianLockPercentage}% (across ${medianLockSample} read)`,
    );
  }
  return parts.join(" · ") + ".";
}
