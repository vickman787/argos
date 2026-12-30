import type { CaseFile } from "./types";

export type StampKind = "clean" | "caution" | "red";

export function stampKind(caseFile: Pick<CaseFile, "summary">): StampKind {
  if (caseFile.summary.fail > 0) return "red";
  if (caseFile.summary.warn > 0) return "caution";
  return "clean";
}

export function stampText(caseFile: Pick<CaseFile, "summary">): string {
  const kind = stampKind(caseFile);
  return kind === "red" ? "RED FLAGS" : kind === "caution" ? "CAUTION" : "TERMS CLEAN";
}

export function caseUrl(caseFile: Pick<CaseFile, "poolAddress" | "network">, origin = "https://argos.verdiktlabs.site"): string {
  return `${origin}/case?address=${caseFile.poolAddress}&network=${caseFile.network}`;
}

export function shareCardUrl(caseFile: Pick<CaseFile, "poolAddress" | "network">, origin = "https://argos.verdiktlabs.site"): string {
  return `${origin}/api/share-card?address=${caseFile.poolAddress}&network=${caseFile.network}`;
}

export interface HeadlineTerm {
  label: string;
  value: string;
  percentile: number | null;
  verdict: string;
}

/** The three terms a buyer scans first, pulled from the scored findings. Real data only. */
export function headlineTerms(caseFile: CaseFile): HeadlineTerm[] {
  const wanted: [string, string][] = [
    ["locked-liquidity", "Liquidity locked at graduation"],
    ["fee-scheduler", "Anti-sniper fee"],
    ["creator-cut", "Creator share of fees"],
  ];
  const terms: HeadlineTerm[] = [];
  for (const [id, label] of wanted) {
    const finding = caseFile.findings.find((f) => f.id === id);
    if (finding) {
      terms.push({
        label,
        value: finding.value,
        percentile: finding.baselinePercentile,
        verdict: finding.verdict,
      });
    }
  }
  return terms;
}

/** Plain copy-ready post text. Argos never posts this itself. */
export function shareText(caseFile: CaseFile, origin = "https://argos.verdiktlabs.site"): string {
  const name = caseFile.tokenSymbol
    ? `${caseFile.tokenName ?? caseFile.tokenSymbol} (${caseFile.tokenSymbol})`
    : (caseFile.tokenName ?? "This Meteora DBC launch");
  const { pass, warn, fail } = caseFile.summary;
  const lock = caseFile.fields.permanentLockedLiquidityPercentage;
  const lockLine =
    lock === null ? "" : ` Liquidity permanently locked at graduation: ${lock}%.`;
  return (
    `Argos case file: ${name} on ${caseFile.network} — ${stampText(caseFile)} ` +
    `(${pass} pass / ${warn} warn / ${fail} red flags).${lockLine} ` +
    `Scored against ${caseFile.baseline?.n ?? 99} real Meteora DBC launches. ` +
    `Before you buy the launch, open its case file: ${caseUrl(caseFile, origin)}`
  );
}
