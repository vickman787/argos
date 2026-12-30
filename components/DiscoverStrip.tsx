"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { DiscoverResult } from "@/lib/discover";
import { shortAddress } from "@/lib/address";

/**
 * Launches from the first page of Meteora's DBC index. The index is not
 * chronological, so this never claims "latest". Counts are config terms
 * only; the full case file adds holders and curve progress.
 */
export function DiscoverStrip() {
  const [data, setData] = useState<DiscoverResult | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/discover")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((body) => live && setData(body))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  return (
    <section className="dossier section" aria-label="Launches from the DBC index">
      <h2>From the DBC index</h2>
      <p>
        {data?.indexTotal
          ? `${data.indexTotal.toLocaleString("en-US")} launches sit in Meteora's DBC index. `
          : ""}
        These are the first page of that index — it is not ordered by time, so Argos does not call
        them the latest. Counts cover config terms only; open a case file for holders and curve
        progress.
      </p>
      {failed && <p className="loading">The index could not be read right now. Paste a pool above instead.</p>}
      {!data && !failed && <p className="loading">Reading launches from the index…</p>}
      {data && (
        <div className="discover-grid">
          {data.launches.map((launch) => (
            <Link
              key={launch.poolAddress}
              className="discover-card"
              href={`/case?address=${launch.poolAddress}&network=mainnet`}
            >
              <span className="discover-name">
                {launch.tokenName} <small>({launch.tokenSymbol})</small>
              </span>
              <span className="discover-meta">
                Creator {shortAddress(launch.creator)} ·{" "}
                {launch.permanentLockedLiquidityPercentage === null
                  ? "lock not readable"
                  : `${launch.permanentLockedLiquidityPercentage}% locked at graduation`}
              </span>
              <span className="discover-counts">
                <b className="pass">{launch.summary.pass} pass</b>
                <b className="warn">{launch.summary.warn} warn</b>
                <b className="fail">{launch.summary.fail} red</b>
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
