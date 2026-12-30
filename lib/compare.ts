import { parseAddress } from "./address";
import { creatorSummaryLine, type CreatorHistory } from "./creator";
import type { CaseFile, Network, Verdict } from "./types";

export type CompareSide = "a" | "b";
export type RowWinner = CompareSide | "tie" | "unknown";
export type NetworkChoice = Network | "auto";

export interface CompareParams {
  a: string;
  an: NetworkChoice;
  b: string;
  bn: NetworkChoice;
}

export interface CompareCell {
  value: string;
  percentile: number | null;
  note: string | null;
}

export interface CompareRow {
  id: string;
  label: string;
  a: CompareCell;
  b: CompareCell;
  winner: RowWinner;
  /** Plain-language reason for the marker, shown under the row. */
  reason: string;
}

const networkChoice = (v: string | null | undefined): NetworkChoice =>
  v === "devnet" ? "devnet" : v === "mainnet" ? "mainnet" : "auto";

/** Parse /compare?a=&an=&b=&bn= params. Addresses stay raw; per-side validation happens in the UI. */
export function parseCompareParams(params: {
  a?: string | null;
  an?: string | null;
  b?: string | null;
  bn?: string | null;
}): CompareParams {
  return {
    a: (params.a ?? "").trim(),
    an: networkChoice(params.an),
    b: (params.b ?? "").trim(),
    bn: networkChoice(params.bn),
  };
}

export function compareUrl(p: CompareParams, origin = ""): string {
  const q = new URLSearchParams({ a: p.a, an: p.an, b: p.b, bn: p.bn });
  return `${origin}/compare?${q.toString()}`;
}

export function swapCompareParams(p: CompareParams): CompareParams {
  return { a: p.b, an: p.bn, b: p.a, bn: p.an };
}

/** Validate one side's input; returns the plain-language error or null. */
export function compareSideError(raw: string): string | null {
  const parsed = parseAddress(raw);
  return parsed.ok ? null : parsed.error;
}

const verdictRank: Record<Verdict, number> = { pass: 3, warn: 2, info: 1, fail: 0 };

function finding(caseFile: CaseFile, id: string) {
  return caseFile.findings.find((f) => f.id === id) ?? null;
}

function cell(value: string, percentile: number | null = null, note: string | null = null): CompareCell {
  return { value, percentile, note };
}

/** Higher-is-safer numeric comparison with honest unknown/tie states. */
function higherWins(a: number | null, b: number | null): RowWinner {
  if (a === null || b === null) return "unknown";
  if (a === b) return "tie";
  return a > b ? "a" : "b";
}

function lowerWins(a: number | null, b: number | null): RowWinner {
  if (a === null || b === null) return "unknown";
  if (a === b) return "tie";
  return a < b ? "a" : "b";
}

const pct = (v: number | null) => (v === null ? "not readable" : `${v}%`);
const bps = (v: number | null) =>
  v === null ? "not readable" : `${(v / 100).toFixed(v % 100 === 0 ? 0 : 2)}% (${v} bps)`;
const round = (v: number) =>
  Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : Math.round(v * 100) / 100;

function antiSniperWinner(a: CaseFile, b: CaseFile): RowWinner {
  const fa = finding(a, "fee-scheduler");
  const fb = finding(b, "fee-scheduler");
  if (!fa || !fb || a.fields.startingFeeBps === null || b.fields.startingFeeBps === null) {
    return "unknown";
  }
  const rankDiff = verdictRank[fa.verdict] - verdictRank[fb.verdict];
  if (rankDiff !== 0) return rankDiff > 0 ? "a" : "b";
  const aSched = (a.fields.feeSchedulerPeriods ?? 0) > 0;
  const bSched = (b.fields.feeSchedulerPeriods ?? 0) > 0;
  if (aSched && bSched) return higherWins(a.fields.startingFeeBps, b.fields.startingFeeBps);
  if (!aSched && !bSched) return lowerWins(a.fields.startingFeeBps, b.fields.startingFeeBps);
  // Same verdict rank: a decaying anti-sniper fee protects early buyers, a flat fee does not.
  return aSched ? "a" : "b";
}

function graduationCell(c: CaseFile): CompareCell {
  const f = c.fields;
  const threshold =
    f.migrationQuoteThreshold === null
      ? "threshold not readable"
      : `${round(f.migrationQuoteThreshold)} ${f.quoteSymbol ?? "quote"}`;
  const progress = f.isMigrated
    ? "graduated"
    : f.graduationProgress === null
      ? "progress not readable"
      : `${round(f.graduationProgress * 100)}% of threshold`;
  return cell(`${threshold} · ${progress}`, finding(c, "migration")?.baselinePercentile ?? null);
}

function graduationWinner(a: CaseFile, b: CaseFile): RowWinner {
  const am = a.fields.isMigrated;
  const bm = b.fields.isMigrated;
  if (am === null || bm === null) return "unknown";
  if (am !== bm) return am ? "a" : "b";
  if (am && bm) return "tie";
  return higherWins(a.fields.graduationProgress, b.fields.graduationProgress);
}

function metadataWinner(a: CaseFile, b: CaseFile): RowWinner {
  const av = a.fields.tokenUpdateAuthority;
  const bv = b.fields.tokenUpdateAuthority;
  if (!av || !bv) return "unknown";
  if (av === bv) return "tie";
  if (av === "Immutable") return "a";
  if (bv === "Immutable") return "b";
  return "tie";
}

function creatorCell(history: CreatorHistory | null | undefined): CompareCell {
  if (history === undefined) return cell("reading…");
  if (history === null) return cell("not readable");
  return cell(creatorSummaryLine(history).replace(/\.$/, ""));
}

function creatorWinner(
  a: CreatorHistory | null | undefined,
  b: CreatorHistory | null | undefined,
): RowWinner {
  if (!a || !b) return "unknown";
  const byLock = higherWins(a.medianLockPercentage, b.medianLockPercentage);
  if (byLock !== "tie") return byLock;
  // Same median lock: the creator with fewer prior launches carries less serial-launch risk.
  return lowerWins(a.totalFound, b.totalFound);
}

/**
 * Term-by-term comparison rows. Winner = safer side on that term only,
 * by the same fixed thresholds the case file scores with. Unknown when a
 * term could not be read on either side; never guessed.
 */
export function buildCompareRows(
  a: CaseFile,
  b: CaseFile,
  creatorA?: CreatorHistory | null,
  creatorB?: CreatorHistory | null,
): CompareRow[] {
  const rows: CompareRow[] = [];
  const push = (
    id: string,
    label: string,
    cellA: CompareCell,
    cellB: CompareCell,
    winner: RowWinner,
    reason: string,
  ) => rows.push({ id, label, a: cellA, b: cellB, winner, reason });

  push(
    "locked-liquidity",
    "Liquidity permanently locked",
    cell(pct(a.fields.permanentLockedLiquidityPercentage), finding(a, "locked-liquidity")?.baselinePercentile ?? null),
    cell(pct(b.fields.permanentLockedLiquidityPercentage), finding(b, "locked-liquidity")?.baselinePercentile ?? null),
    higherWins(a.fields.permanentLockedLiquidityPercentage, b.fields.permanentLockedLiquidityPercentage),
    "More locked liquidity cannot be pulled after graduation.",
  );

  push(
    "anti-sniper",
    "Anti-sniper fee",
    cell(finding(a, "fee-scheduler")?.value ?? "not readable", finding(a, "fee-scheduler")?.baselinePercentile ?? null),
    cell(finding(b, "fee-scheduler")?.value ?? "not readable", finding(b, "fee-scheduler")?.baselinePercentile ?? null),
    antiSniperWinner(a, b),
    "A high starting fee that decays taxes snipers; a flat fee charges everyone the same.",
  );

  const steadyA = a.fields.endingFeeBps ?? a.fields.startingFeeBps;
  const steadyB = b.fields.endingFeeBps ?? b.fields.startingFeeBps;
  push(
    "steady-fee",
    "Steady trading fee",
    cell(bps(steadyA), finding(a, "ending-fee")?.baselinePercentile ?? null),
    cell(bps(steadyB), finding(b, "ending-fee")?.baselinePercentile ?? null),
    lowerWins(steadyA, steadyB),
    "What a normal buyer pays once any anti-sniper decay finishes. Lower is cheaper.",
  );

  push(
    "creator-cut",
    "Creator share of trading fees",
    cell(pct(a.fields.creatorTradingFeePercentage), finding(a, "creator-cut")?.baselinePercentile ?? null),
    cell(pct(b.fields.creatorTradingFeePercentage), finding(b, "creator-cut")?.baselinePercentile ?? null),
    lowerWins(a.fields.creatorTradingFeePercentage, b.fields.creatorTradingFeePercentage),
    "A lower creator share is less steady extraction from traders.",
  );

  push(
    "graduation",
    "Graduation threshold and progress",
    graduationCell(a),
    graduationCell(b),
    graduationWinner(a, b),
    "Graduated beats still on the curve; otherwise further along the curve is closer to migrated liquidity.",
  );

  push(
    "metadata",
    "Token metadata authority",
    cell(a.fields.tokenUpdateAuthority ?? "not readable"),
    cell(b.fields.tokenUpdateAuthority ?? "not readable"),
    metadataWinner(a, b),
    "Immutable metadata cannot be renamed or repointed after launch.",
  );

  const holderNote = (c: CaseFile) =>
    c.fields.top10HolderPercentage === null
      ? "not scored — could not be read"
      : c.fields.isMigrated
        ? "after graduation; top account is likely the migrated pool vault, shown for context"
        : `from ${c.fields.holderAccountsSampled ?? 0} token accounts, curve vault excluded`;
  push(
    "holders",
    "Top 10 holders",
    cell(
      a.fields.top10HolderPercentage === null ? "not readable" : `${round(a.fields.top10HolderPercentage)}% of supply`,
      null,
      holderNote(a),
    ),
    cell(
      b.fields.top10HolderPercentage === null ? "not readable" : `${round(b.fields.top10HolderPercentage)}% of supply`,
      null,
      holderNote(b),
    ),
    lowerWins(a.fields.top10HolderPercentage, b.fields.top10HolderPercentage),
    "Lower concentration means fewer wallets can move the price. No marker when either side could not be read.",
  );

  push(
    "creator-history",
    "Creator history",
    creatorCell(creatorA),
    creatorCell(creatorB),
    creatorWinner(creatorA, creatorB),
    "Higher median locked liquidity across the creator's launches; fewer prior launches breaks a tie.",
  );

  return rows;
}

export interface CompareOverall {
  winner: RowWinner;
  aWins: number;
  bWins: number;
  ties: number;
  unknowns: number;
  line: string;
}

function displayName(c: CaseFile): string {
  return c.tokenSymbol
    ? `${c.tokenName ?? c.tokenSymbol} (${c.tokenSymbol})`
    : (c.tokenName ?? "This launch");
}

/**
 * Overall line only when the rows and red-flag counts support it:
 * a margin of two or more row wins, or a one-row margin backed by fewer
 * red flags. Otherwise Argos says there is no clear safer side.
 */
export function compareOverall(a: CaseFile, b: CaseFile, rows: CompareRow[]): CompareOverall {
  const aWins = rows.filter((r) => r.winner === "a").length;
  const bWins = rows.filter((r) => r.winner === "b").length;
  const ties = rows.filter((r) => r.winner === "tie").length;
  const unknowns = rows.filter((r) => r.winner === "unknown").length;
  const base = { aWins, bWins, ties, unknowns };

  if (a.poolAddress === b.poolAddress && a.network === b.network) {
    return { ...base, winner: "tie", line: "Same launch on both sides — the terms are identical by definition." };
  }

  const margin = aWins - bWins;
  // A red-flag difference breaks a row tie: rows weigh every term equally,
  // but a failed check is the verdict the case file itself stamps.
  const decisive =
    Math.abs(margin) >= 2 ||
    (margin >= 0 && a.summary.fail < b.summary.fail) ||
    (margin <= 0 && b.summary.fail < a.summary.fail);

  if (!decisive) {
    return {
      ...base,
      winner: "tie",
      line: `No clear safer side: ${aWins} term${aWins === 1 ? "" : "s"} to ${bWins}, with ${ties} tied and ${unknowns} not readable. Read both case files before buying either.`,
    };
  }

  const winnerSide: CompareSide =
    margin > 0 || (margin === 0 && a.summary.fail < b.summary.fail) ? "a" : "b";
  const winnerCase = winnerSide === "a" ? a : b;
  const winnerWins = winnerSide === "a" ? aWins : bWins;
  const loserWins = winnerSide === "a" ? bWins : aWins;
  return {
    ...base,
    winner: winnerSide,
    line:
      `Safer terms: ${displayName(winnerCase)} — ` +
      (winnerWins === loserWins
        ? `terms tied ${winnerWins} to ${loserWins} (${ties} tied, ${unknowns} not readable), but it carries fewer red flags, `
        : `ahead on ${winnerWins} of ${rows.length} terms (${winnerWins} to ${loserWins}, ${ties} tied, ${unknowns} not readable), `) +
      `${winnerCase.summary.pass} pass / ${winnerCase.summary.warn} warn / ${winnerCase.summary.fail} red flags. ` +
      "Safer terms are not a promise the token is a good buy.",
  };
}
