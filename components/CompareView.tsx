"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { CaseFile } from "@/lib/types";
import type { CreatorHistory } from "@/lib/creator";
import { shortAddress } from "@/lib/address";
import {
  buildCompareRows,
  compareOverall,
  compareSideError,
  compareUrl,
  parseCompareParams,
  swapCompareParams,
  type CompareParams,
  type NetworkChoice,
} from "@/lib/compare";
import { stampKind, stampText } from "@/lib/share";
import demo from "@/data/demo.json";
import { baseline } from "@/lib/baseline";

const PRESET: CompareParams = {
  a: demo.pool,
  an: "devnet",
  b: baseline.example?.pool ?? "",
  bn: "mainnet",
};

interface SideState {
  caseFile: CaseFile | null;
  creator: CreatorHistory | null | undefined;
  error: string | null;
  loading: boolean;
}

const emptySide: SideState = { caseFile: null, creator: undefined, error: null, loading: false };

function Stamp({ caseFile }: { caseFile: CaseFile }) {
  const kind = stampKind(caseFile);
  return (
    <div className={`stamp ${kind}`} role="status" aria-label={`Verdict: ${stampText(caseFile)}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        {kind === "red" ? (
          <path d="M12 3 L22 20 H2 Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        ) : kind === "caution" ? (
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.2" />
        ) : (
          <path d="M4 12.5 L9.5 18 L20 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
      {stampText(caseFile)}
    </div>
  );
}

function SideCard({ side, label }: { side: SideState; label: string }) {
  if (side.loading) return <section className="dossier compare-side"><p className="loading">Reading {label} from Solana…</p></section>;
  if (side.error) {
    return (
      <section className="dossier compare-side">
        <p className="case-label">{label}</p>
        <div className="error" role="alert">{side.error}</div>
      </section>
    );
  }
  const c = side.caseFile;
  if (!c) return <section className="dossier compare-side"><p className="loading">Paste a launch above.</p></section>;
  return (
    <section className="dossier compare-side" aria-label={`${label} verdict`}>
      <p className="case-label">{label} · Case № {shortAddress(c.poolAddress)}</p>
      <h2>
        {c.tokenName ?? "Unnamed launch"}
        {c.tokenSymbol ? ` (${c.tokenSymbol})` : ""}
      </h2>
      <div className="badges">
        <span className={`badge ${c.network}`}>{c.network}</span>
        <span className="badge">{c.fields.isMigrated ? "Graduated" : "On bonding curve"}</span>
      </div>
      <Stamp caseFile={c} />
      <div className="score-row">
        <span className="score"><b>{c.summary.pass}</b> pass</span>
        <span className="score"><b>{c.summary.warn}</b> warn</span>
        <span className="score"><b>{c.summary.fail}</b> red flags</span>
      </div>
      <p className="compare-case-link">
        <Link href={`/case?address=${c.poolAddress}&network=${c.network}`}>Open the full case file →</Link>
      </p>
    </section>
  );
}

export function CompareView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasParams = searchParams.has("a") || searchParams.has("b");
  const initial = hasParams
    ? parseCompareParams({
        a: searchParams.get("a"),
        an: searchParams.get("an"),
        b: searchParams.get("b"),
        bn: searchParams.get("bn"),
      })
    : PRESET;

  const [form, setForm] = useState<CompareParams>(initial);
  const [submitted, setSubmitted] = useState<CompareParams>(initial);
  const [sideA, setSideA] = useState<SideState>(emptySide);
  const [sideB, setSideB] = useState<SideState>(emptySide);
  const [copied, setCopied] = useState(false);
  const runRef = useRef(0);

  const loadSide = useCallback(
    async (address: string, network: NetworkChoice, set: (s: SideState) => void, run: number) => {
      const error = compareSideError(address);
      if (error) {
        set({ caseFile: null, creator: undefined, error, loading: false });
        return;
      }
      set({ caseFile: null, creator: undefined, error: null, loading: true });
      try {
        const res = await fetch(
          `/api/case?address=${encodeURIComponent(address.trim())}&network=${network}`,
        );
        const body = await res.json();
        if (runRef.current !== run) return;
        if (!res.ok) {
          set({ caseFile: null, creator: undefined, error: body.error ?? "That launch could not be read.", loading: false });
          return;
        }
        const caseFile = body as CaseFile;
        set({ caseFile, creator: undefined, error: null, loading: false });
        // Creator history follows the case read; the rows update when it lands.
        fetch(
          `/api/creator?creator=${encodeURIComponent(caseFile.creator)}&network=${caseFile.network}&pool=${encodeURIComponent(caseFile.poolAddress)}`,
        )
          .then(async (r) => {
            const history = await r.json();
            if (runRef.current !== run) return;
            set({ caseFile, creator: r.ok ? (history as CreatorHistory) : null, error: null, loading: false });
          })
          .catch(() => {
            if (runRef.current === run) {
              set({ caseFile, creator: null, error: null, loading: false });
            }
          });
      } catch {
        if (runRef.current === run) {
          set({ caseFile: null, creator: undefined, error: "Could not reach the Argos server. Check your connection and try again.", loading: false });
        }
      }
    },
    [],
  );

  useEffect(() => {
    const run = ++runRef.current;
    // Both sides read in parallel; each reuses the shared case cache and bounded holder budget.
    void loadSide(submitted.a, submitted.an, setSideA, run);
    void loadSide(submitted.b, submitted.bn, setSideB, run);
  }, [submitted, loadSide]);

  const submit = (next: CompareParams) => {
    setForm(next);
    setSubmitted(next);
    router.replace(compareUrl(next), { scroll: false });
  };

  const both = sideA.caseFile && sideB.caseFile ? { a: sideA.caseFile, b: sideB.caseFile } : null;
  const rows = both ? buildCompareRows(both.a, both.b, sideA.creator, sideB.creator) : [];
  const overall = both ? compareOverall(both.a, both.b, rows) : null;
  const crossNetwork = both && both.a.network !== both.b.network;

  const sideForm = (side: "a" | "b", label: string) => {
    const error = compareSideError(form[side]);
    const showError = form[side].trim().length > 0 && error !== null && submitted[side] === form[side];
    return (
      <div className="compare-input">
        <label htmlFor={`compare-${side}`}>{label}</label>
        <div className="compare-input-row">
          <input
            id={`compare-${side}`}
            value={form[side]}
            onChange={(e) => setForm({ ...form, [side]: e.target.value })}
            placeholder="DBC pool address or token mint"
            spellCheck={false}
          />
          <select
            value={form[side === "a" ? "an" : "bn"]}
            onChange={(e) =>
              setForm({ ...form, [side === "a" ? "an" : "bn"]: e.target.value as NetworkChoice })
            }
            aria-label={`${label} network`}
          >
            <option value="auto">Auto network</option>
            <option value="mainnet">Mainnet</option>
            <option value="devnet">Devnet</option>
          </select>
        </div>
        {showError && (
          <div className="error" role="alert">{error}</div>
        )}
      </div>
    );
  };

  return (
    <main>
      <section className="hero compare-hero">
        <p className="eyebrow">Compare two launches</p>
        <h1 className="page-title">
          Two case files, <em>term by term.</em>
        </h1>
        <p className="subline">
          Paste two Meteora DBC pools or mints. Argos stamps both verdicts and marks the safer
          side on each term, against the same baseline of real launches.
        </p>
      </section>

      <section className="dossier" aria-label="Choose two launches to compare">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(form);
          }}
        >
          <div className="compare-form">
            {sideForm("a", "Launch A")}
            <button
              type="button"
              className="chip ivory swap-btn"
              aria-label="Swap launch A and launch B"
              onClick={() => submit(swapCompareParams(form))}
            >
              ⇄ Swap
            </button>
            {sideForm("b", "Launch B")}
          </div>
          <div className="chips">
            <button className="btn" type="submit">Compare</button>
            <button type="button" className="chip" onClick={() => submit(PRESET)}>
              Argos devnet vs Fronk
            </button>
            <button
              type="button"
              className="chip ivory"
              onClick={async () => {
                await navigator.clipboard
                  .writeText(compareUrl(submitted, window.location.origin))
                  .catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
            >
              {copied ? "Copied" : "Copy compare link"}
            </button>
          </div>
        </form>
      </section>

      <div className="compare-sides">
        <SideCard side={sideA} label="Launch A" />
        <SideCard side={sideB} label="Launch B" />
      </div>

      {both && overall && (
        <section className="dossier section" aria-label="Term by term comparison">
          <h2>Term by term</h2>
          {crossNetwork && (
            <p className="method-note">
              Cross-network compare: {both.a.network} against {both.b.network}. Terms are scored
              the same way on both networks; holder reads and creator history stay on each
              launch&apos;s own network.
            </p>
          )}
          <p className="creator-summary">{overall.line}</p>
          <div className="compare-rows">
            <div className="compare-row compare-row-head" aria-hidden="true">
              <span>Term</span>
              <span>{both.a.tokenSymbol ?? "Launch A"}</span>
              <span>{both.b.tokenSymbol ?? "Launch B"}</span>
            </div>
            {rows.map((row) => (
              <div key={row.id} className="compare-row">
                <div className="compare-term">
                  {row.label}
                  <small>{row.reason}</small>
                </div>
                {(["a", "b"] as const).map((side) => (
                  <div key={side} className={`compare-cell${row.winner === side ? " winner" : ""}`}>
                    <span className="compare-value">{row[side].value}</span>
                    {row[side].percentile !== null && (
                      <small>{row[side].percentile}th percentile vs baseline</small>
                    )}
                    {row[side].note && <small>{row[side].note}</small>}
                    {row.winner === side && (
                      <span className="safer-marker">
                        <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 12.5 L9.5 18 L20 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Safer on this term
                      </span>
                    )}
                    {row.winner === "tie" && side === "a" && <span className="tie-marker">Tied</span>}
                    {row.winner === "unknown" && side === "a" && (
                      <span className="tie-marker">No marker — not readable</span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="method-note">
            Markers compare launch terms only, using the same fixed thresholds as each case file.
            Percentiles are context from the baseline of {both.a.baseline?.n ?? 99} sampled
            launches. Not financial advice.
          </p>
        </section>
      )}
    </main>
  );
}
