import type { Baseline, CaseFields, Finding, Verdict } from "./types";

/** Percentile rank of value within a sorted sample (0..100), or null when there is no usable sample. */
export function percentileRank(value: number, sample: number[]): number | null {
  const clean = sample.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (clean.length < 10) return null;
  const below = clean.filter((x) => x < value).length;
  const equal = clean.filter((x) => x === value).length;
  return Math.round(((below + equal / 2) / clean.length) * 100);
}

export function distribution(values: number[]) {
  const clean = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!clean.length) return null;
  const at = (q: number) => clean[Math.min(clean.length - 1, Math.floor(q * clean.length))];
  return { n: clean.length, min: clean[0], p25: at(0.25), median: at(0.5), p75: at(0.75), max: clean[clean.length - 1] };
}

const bps = (v: number | null) => (v === null ? "not readable" : `${(v / 100).toFixed(v % 100 === 0 ? 0 : 2)}% (${v} bps)`);
const pct = (v: number | null) => (v === null ? "not readable" : `${v}%`);

function baselineValues(baseline: Baseline | null, key: keyof CaseFields): number[] {
  if (!baseline) return [];
  return baseline.samples
    .map((s) => s.fields[key])
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
}

function note(baseline: Baseline | null, key: keyof CaseFields, unit: string): string | null {
  const d = baseline?.distributions[key];
  if (!d) return null;
  return `Baseline of ${d.n} sampled launches: median ${round(d.median)}${unit}, middle half ${round(d.p25)}–${round(d.p75)}${unit}.`;
}

const round = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : Math.round(v * 100) / 100);

/**
 * Verdict rules are fixed thresholds, documented in docs/METHOD.md.
 * Baseline percentiles are context only; they never change a verdict.
 */
export function buildFindings(fields: CaseFields, baseline: Baseline | null): Finding[] {
  const findings: Finding[] = [];
  const add = (
    id: string,
    label: string,
    value: string,
    verdict: Verdict,
    detail: string,
    baselineKey?: keyof CaseFields,
    baselineUnit = "",
  ) => {
    const raw = baselineKey ? fields[baselineKey] : null;
    findings.push({
      id,
      label,
      value,
      verdict,
      detail,
      baselinePercentile:
        baselineKey && typeof raw === "number" ? percentileRank(raw, baselineValues(baseline, baselineKey)) : null,
      baselineNote: baselineKey ? note(baseline, baselineKey, baselineUnit) : null,
    });
  };

  // Anti-sniper fee scheduler
  if (fields.startingFeeBps === null) {
    add("fee-scheduler", "Anti-sniper fee", "not readable", "info", "The config's base fee could not be read, so Argos does not guess it.");
  } else if (fields.feeSchedulerPeriods && fields.feeSchedulerPeriods > 0) {
    const verdict: Verdict = fields.startingFeeBps >= 1000 ? "pass" : fields.startingFeeBps >= 300 ? "warn" : "fail";
    add(
      "fee-scheduler",
      "Anti-sniper fee",
      `${bps(fields.startingFeeBps)} → ${bps(fields.endingFeeBps)}`,
      verdict,
      `Fee starts high and decays over ${fields.feeSchedulerPeriods} periods (${fields.feeSchedulerDuration} ${fields.feeSchedulerUnit ?? ""} total, ${fields.feeSchedulerMode ?? "scheduler"}). Early snipers pay the starting fee; later buyers pay the ending fee.`,
      "startingFeeBps",
      " bps",
    );
  } else {
    const verdict: Verdict = fields.startingFeeBps <= 200 ? "pass" : fields.startingFeeBps <= 500 ? "warn" : "fail";
    add(
      "fee-scheduler",
      "Trading fee (no scheduler)",
      bps(fields.startingFeeBps),
      verdict,
      "This launch has a flat fee with no anti-sniper decay, so the first buyer pays the same rate as everyone else.",
      "startingFeeBps",
      " bps",
    );
  }

  // Ending / steady fee
  if (fields.endingFeeBps !== null && fields.feeSchedulerPeriods) {
    const verdict: Verdict = fields.endingFeeBps <= 200 ? "pass" : fields.endingFeeBps <= 500 ? "warn" : "fail";
    add("ending-fee", "Steady trading fee", bps(fields.endingFeeBps), verdict,
      "What a normal buyer pays once the anti-sniper decay finishes.", "endingFeeBps", " bps");
  }

  // Dynamic fee
  add("dynamic-fee", "Dynamic fee", fields.dynamicFeeEnabled === null ? "not readable" : fields.dynamicFeeEnabled ? "enabled" : "disabled",
    fields.dynamicFeeEnabled ? "pass" : "info",
    fields.dynamicFeeEnabled
      ? "Fees rise with volatility, which taxes sniping during sharp moves."
      : "No volatility-based fee on top of the base fee.");

  // Creator cut
  if (fields.creatorTradingFeePercentage !== null) {
    const v = fields.creatorTradingFeePercentage;
    add("creator-cut", "Creator share of trading fees", pct(v), v <= 50 ? "pass" : v <= 80 ? "warn" : "fail",
      "Share of trading fees paid to the token creator rather than the launch partner. A high creator share is not theft, but it is a steady extraction from traders.",
      "creatorTradingFeePercentage", "%");
  }

  // Locked liquidity at migration
  if (fields.permanentLockedLiquidityPercentage !== null) {
    const v = fields.permanentLockedLiquidityPercentage;
    add("locked-liquidity", "Liquidity permanently locked at graduation", pct(v),
      v >= 50 ? "pass" : v >= 10 ? "warn" : "fail",
      `Partner ${pct(fields.partnerPermanentLockedLiquidityPercentage)} + creator ${pct(fields.creatorPermanentLockedLiquidityPercentage)} permanent. Unlocked share: ${pct(fields.unlockedLiquidityPercentage)}. Locked liquidity cannot be pulled after graduation.`,
      "permanentLockedLiquidityPercentage", "%");
  }

  // Migration
  add("migration", "Graduation target", fields.migrationTarget ?? "not readable",
    fields.migrationTarget === "DAMM v2" ? "pass" : fields.migrationTarget ? "warn" : "info",
    fields.migrationQuoteThreshold !== null
      ? `The curve graduates after collecting ${round(fields.migrationQuoteThreshold)} ${fields.quoteSymbol ?? "quote tokens"}.`
      : "Migration threshold not readable.",
    fields.quoteSymbol === "SOL" ? "migrationQuoteThreshold" : undefined, " SOL");

  if (fields.graduationProgress !== null) {
    add("progress", "Curve progress", `${Math.round(fields.graduationProgress * 1000) / 10}%`,
      fields.isMigrated ? "pass" : "info",
      fields.isMigrated
        ? "This launch has already graduated off the bonding curve."
        : `Quote reserve ${fields.quoteReserve === null ? "not readable" : `${round(fields.quoteReserve)} ${fields.quoteSymbol ?? ""}`} against the graduation threshold.`);
  }

  // Token authority
  if (fields.tokenUpdateAuthority) {
    add("authority", "Token metadata authority", fields.tokenUpdateAuthority,
      fields.tokenUpdateAuthority === "Immutable" ? "pass" : "warn",
      fields.tokenUpdateAuthority === "Immutable"
        ? "Name, symbol and metadata cannot be changed after launch."
        : "Metadata can still be updated by the authority holder. Check that the name and links you see are the ones that stay.");
  }

  // Holder concentration (absolute rule, no baseline: sampled launches are mostly dead, so a baseline would mislead)
  if (fields.top10HolderPercentage !== null) {
    const v = fields.top10HolderPercentage;
    add("holders", "Top 10 holders (excl. curve vault)", `${round(v)}% of supply`,
      fields.isMigrated ? "info" : v <= 30 ? "pass" : v <= 60 ? "warn" : "fail",
      `Largest holder ${fields.top1HolderPercentage === null ? "not readable" : `${round(fields.top1HolderPercentage)}%`}, top 5 ${fields.top5HolderPercentage === null ? "not readable" : `${round(fields.top5HolderPercentage)}%`}, from ${fields.holderAccountsSampled ?? 0} token accounts (${fields.holderSource === "token-account-scan" ? "token-account scan" : "largest-accounts read"}). The bonding-curve vault holding unsold supply is excluded.${fields.isMigrated ? " This launch has graduated, so the largest account is likely the migrated pool vault and the number is shown for context, not scored." : " Fresh launches naturally concentrate; treat this as a size warning, not proof of a rug."}`);
  } else {
    add("holders", "Holder concentration", "not readable", "info",
      "Largest token accounts could not be read for this mint within a few seconds (public RPCs rate-limit that call), so no concentration number is shown and this check is not scored.");
  }

  return findings;
}

export function summarize(findings: Finding[]) {
  const pass = findings.filter((f) => f.verdict === "pass").length;
  const warn = findings.filter((f) => f.verdict === "warn").length;
  const fail = findings.filter((f) => f.verdict === "fail").length;
  const headline =
    fail > 0
      ? `${fail} red flag${fail === 1 ? "" : "s"} in the launch terms. Read them before buying.`
      : warn > 0
        ? `No red flags, ${warn} thing${warn === 1 ? "" : "s"} to weigh before buying.`
        : "Launch terms pass every check Argos runs. That is not a promise the token is a good buy.";
  return { pass, warn, fail, headline };
}
