"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { CaseFile } from "@/lib/types";
import { creatorSummaryLine, type CreatorHistory as History } from "@/lib/creator";
import { shortAddress } from "@/lib/address";

/** Other DBC launches by the same creator wallet, counted on-chain. */
export function CreatorHistory({ caseFile }: { caseFile: CaseFile }) {
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(
      `/api/creator?creator=${encodeURIComponent(caseFile.creator)}&network=${caseFile.network}&pool=${encodeURIComponent(caseFile.poolAddress)}`,
    )
      .then(async (res) => {
        const body = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(body.error ?? "Creator history could not be read.");
        else setHistory(body as History);
      })
      .catch(() => {
        if (!cancelled) setError("Creator history could not be read right now.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [caseFile.creator, caseFile.network, caseFile.poolAddress]);

  const explorerCreator = `https://explorer.solana.com/address/${caseFile.creator}${
    caseFile.network === "devnet" ? "?cluster=devnet" : ""
  }`;

  return (
    <section className="dossier section" aria-label="Creator history">
      <h2>Creator history</h2>
      <p>
        Creator{" "}
        <a href={explorerCreator} target="_blank" rel="noreferrer">
          <code>{shortAddress(caseFile.creator)}</code>
        </a>{" "}
        — every other Meteora DBC launch from this wallet, counted on-chain. A creator who
        launches weekly with 0% locked is a different risk from a first launch with 100% locked.
      </p>
      {loading && <p className="loading">Counting this creator&apos;s DBC pools on {caseFile.network}…</p>}
      {error && (
        <div className="error" role="alert">
          {error} You can inspect the wallet on{" "}
          <a href={explorerCreator} target="_blank" rel="noreferrer">
            Solana Explorer
          </a>
          .
        </div>
      )}
      {history && (
        <>
          <p className="creator-summary">{creatorSummaryLine(history)}</p>
          {history.shown.length > 0 && (
            <div className="table-scroll">
              <table className="terms">
                <thead>
                  <tr>
                    <th>Launch</th>
                    <th>State</th>
                    <th>Liquidity locked</th>
                    <th>Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {history.shown.map((launch) => (
                    <tr key={launch.poolAddress} className={launch.isCurrent ? "current-row" : undefined}>
                      <td>
                        <Link href={`/case?address=${launch.poolAddress}&network=${history.network}`}>
                          {launch.tokenName ?? launch.tokenSymbol ?? shortAddress(launch.poolAddress)}
                          {launch.tokenSymbol && launch.tokenName ? ` (${launch.tokenSymbol})` : ""}
                        </Link>
                        <div className="creator-pool">
                          <code>{shortAddress(launch.poolAddress)}</code>
                          {launch.isCurrent ? " · this case" : ""}
                        </div>
                      </td>
                      <td>
                        {launch.isMigrated === null
                          ? "not readable"
                          : launch.isMigrated
                            ? "Graduated"
                            : "On bonding curve"}
                      </td>
                      <td>
                        {launch.permanentLockedLiquidityPercentage === null
                          ? "not readable"
                          : `${launch.permanentLockedLiquidityPercentage}%`}
                      </td>
                      <td>
                        {launch.summary
                          ? `${launch.summary.pass} pass / ${launch.summary.warn} warn / ${launch.summary.fail} red`
                          : "not readable"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="method-note">{history.method}</p>
        </>
      )}
    </section>
  );
}
