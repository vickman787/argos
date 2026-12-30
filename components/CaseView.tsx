"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { CaseFile } from "@/lib/types";
import { shortAddress } from "@/lib/address";
import demo from "@/data/demo.json";
import { ShareVerdict } from "@/components/ShareVerdict";
import { CreatorHistory } from "@/components/CreatorHistory";

function Stamp({ caseFile }: { caseFile: CaseFile }) {
  const { fail, warn } = caseFile.summary;
  const kind = fail > 0 ? "red" : warn > 0 ? "caution" : "clean";
  const text = fail > 0 ? "Red flags" : warn > 0 ? "Caution" : "Terms clean";
  return (
    <div className={`stamp ${kind}`} role="status" aria-label={`Verdict: ${text}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        {fail > 0 ? (
          <path d="M12 3 L22 20 H2 Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        ) : warn > 0 ? (
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.2" />
        ) : (
          <path d="M4 12.5 L9.5 18 L20 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
      {text}
    </div>
  );
}

function AddressRow({ label, value, href }: { label: string; value: string; href?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="addr">
      <label>{label}</label>
      <code>
        {href ? (
          <a href={href} target="_blank" rel="noreferrer">
            {shortAddress(value)}
          </a>
        ) : (
          shortAddress(value)
        )}
      </code>
      <button
        className="copy-btn"
        onClick={async () => {
          await navigator.clipboard.writeText(value).catch(() => undefined);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function CaseView() {
  const params = useSearchParams();
  const address = params.get("address") ?? demo.pool;
  const network = params.get("network") ?? "devnet";
  const [caseFile, setCaseFile] = useState<CaseFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/case?address=${encodeURIComponent(address)}&network=${network}`)
      .then(async (res) => {
        const body = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(body.error ?? "Something went wrong reading that launch.");
        else setCaseFile(body as CaseFile);
      })
      .catch(() => {
        if (!cancelled) setError("Could not reach the Argos server. Check your connection and try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [address, network]);

  if (loading) return <p className="loading">Reading pool and config accounts from Solana…</p>;
  if (error) {
    return (
      <main>
        <p className="case-label">Case file</p>
        <div className="error" role="alert">
          {error}
        </div>
        <p>
          <Link href="/">Back to the search</Link> and paste a DBC pool address or token mint.
        </p>
      </main>
    );
  }
  if (!caseFile) return null;

  const f = caseFile.fields;
  const rawTerms: [string, string][] = [
    ["Starting fee", f.startingFeeBps === null ? "not readable" : `${f.startingFeeBps} bps`],
    ["Ending fee", f.endingFeeBps === null ? "not readable" : `${f.endingFeeBps} bps`],
    ["Fee scheduler", f.feeSchedulerMode ?? "not readable"],
    ["Scheduler periods", f.feeSchedulerPeriods === null ? "not readable" : String(f.feeSchedulerPeriods)],
    ["Dynamic fee", f.dynamicFeeEnabled === null ? "not readable" : f.dynamicFeeEnabled ? "enabled" : "disabled"],
    ["Collect fee mode", f.collectFeeMode ?? "not readable"],
    ["Creator trading fee share", f.creatorTradingFeePercentage === null ? "not readable" : `${f.creatorTradingFeePercentage}%`],
    ["Migration target", f.migrationTarget ?? "not readable"],
    [
      "Graduation threshold",
      f.migrationQuoteThreshold === null ? "not readable" : `${f.migrationQuoteThreshold} ${f.quoteSymbol ?? ""}`,
    ],
    ["Quote reserve", f.quoteReserve === null ? "not readable" : `${f.quoteReserve} ${f.quoteSymbol ?? ""}`],
    ["Permanent locked liquidity", f.permanentLockedLiquidityPercentage === null ? "not readable" : `${f.permanentLockedLiquidityPercentage}%`],
    ["Unlocked liquidity", f.unlockedLiquidityPercentage === null ? "not readable" : `${f.unlockedLiquidityPercentage}%`],
    ["Pool creation fee", f.poolCreationFeeSol === null ? "not readable" : `${f.poolCreationFeeSol} SOL`],
    ["Metadata authority", f.tokenUpdateAuthority ?? "not readable"],
    ["Fee claimer", caseFile.feeClaimer ?? "not readable"],
    ["Leftover receiver", caseFile.leftoverReceiver ?? "not readable"],
  ];

  return (
    <main>
      <section className="dossier" aria-label="Case file">
        <div className="case-head">
          <div>
            <p className="case-label">Case № {shortAddress(caseFile.poolAddress)}</p>
            <h2>
              {caseFile.tokenName ?? "Unnamed launch"}
              {caseFile.tokenSymbol ? ` (${caseFile.tokenSymbol})` : ""}
            </h2>
            <div className="badges">
              <span className={`badge ${caseFile.network}`}>{caseFile.network}</span>
              <span className="badge">{f.isMigrated ? "Graduated" : "On bonding curve"}</span>
              <span className="badge">Read {new Date(caseFile.readAt).toLocaleTimeString()}</span>
            </div>
            <p className="headline">{caseFile.summary.headline}</p>
            <div className="score-row">
              <span className="score"><b>{caseFile.summary.pass}</b> pass</span>
              <span className="score"><b>{caseFile.summary.warn}</b> warn</span>
              <span className="score"><b>{caseFile.summary.fail}</b> red flags</span>
            </div>
          </div>
          <Stamp caseFile={caseFile} />
        </div>
        <div className="addresses">
          <AddressRow label="Pool" value={caseFile.poolAddress} href={caseFile.explorerPoolUrl} />
          <AddressRow label="Token mint" value={caseFile.baseMint} href={caseFile.explorerMintUrl} />
          <AddressRow label="Creator" value={caseFile.creator} />
          <AddressRow label="Config" value={caseFile.configAddress} />
        </div>
      </section>

      <div className="findings">
        {caseFile.findings.map((finding) => (
          <article key={finding.id} className="dossier finding">
            <div className="finding-top">
              <h3>
                {finding.label}
                <span className={`verdict ${finding.verdict}`}>{finding.verdict}</span>
              </h3>
              <span className="value">
                {finding.value}
                {finding.baselinePercentile !== null && (
                  <small>{finding.baselinePercentile}th percentile vs baseline</small>
                )}
              </span>
            </div>
            <p>{finding.detail}</p>
            {finding.baselinePercentile !== null && (
              <div className="percentile">
                <div className="percentile-track">
                  <div
                    className={`percentile-fill ${finding.verdict}`}
                    style={{ width: `${finding.baselinePercentile}%` }}
                  />
                </div>
                {finding.baselineNote && <div className="percentile-label">{finding.baselineNote}</div>}
              </div>
            )}
          </article>
        ))}
      </div>

      <ShareVerdict caseFile={caseFile} />
      <CreatorHistory caseFile={caseFile} />

      <section className="dossier section">
        <h2>Raw terms</h2>
        <div className="table-scroll">
          <table className="terms">
            <thead>
              <tr><th>Term</th><th>On-chain value</th></tr>
            </thead>
            <tbody>
              {rawTerms.map(([label, value]) => (
                <tr key={label}><td>{label}</td><td>{value}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Verify on chain: <a href={caseFile.explorerPoolUrl} target="_blank" rel="noreferrer">pool account</a>{" "}
          · <a href={caseFile.explorerMintUrl} target="_blank" rel="noreferrer">token mint</a>
          {caseFile.baseline && (
            <>
              {" "}· baseline of {caseFile.baseline.n} sampled launches,{" "}
              <Link href="/baseline">see the dataset</Link>
            </>
          )}
        </p>
      </section>
    </main>
  );
}

