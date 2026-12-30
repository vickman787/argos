import { baseline } from "@/lib/baseline";

const LABELS: Record<string, string> = {
  startingFeeBps: "Starting fee (bps)",
  endingFeeBps: "Ending fee (bps)",
  creatorTradingFeePercentage: "Creator fee share (%)",
  permanentLockedLiquidityPercentage: "Permanent locked liquidity (%)",
  unlockedLiquidityPercentage: "Unlocked liquidity (%)",
  migrationQuoteThreshold: "Graduation threshold (SOL-quoted only)",
  poolCreationFeeSol: "Pool creation fee (SOL)",
};

const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : String(Math.round(v * 1000) / 1000));

export default function BaselinePage() {
  const distributions = baseline.distributions as Record<
    string,
    { n: number; min: number; p25: number; median: number; p75: number; max: number }
  >;
  return (
    <main>
      <p className="eyebrow">Baseline</p>
      <h1 className="page-title">{baseline.readable} real launches, read from chain.</h1>
      <p className="subline">
        Every percentile in a case file comes from this sample. No hand-typed numbers: the dataset
        below is exactly what the site scores against.
      </p>

      <section className="dossier section">
        <h2>How the sample was taken</h2>
        <p>{baseline.method}</p>
        <p>
          Sampled {new Date(baseline.sampledAt).toLocaleString("en-GB")} from {baseline.source}.
          The DBC index held {baseline.indexTotalPools?.toLocaleString("en-US")} pools at sampling
          time. {baseline.attempted} launches were attempted and {baseline.readable} had readable
          pool and config accounts; the rest were excluded and counted here.
        </p>
        <p>
          <a href="/api/baseline">Download the dataset (JSON)</a> — every sampled pool, config and
          extracted field.
        </p>
      </section>

      <section className="dossier section">
        <h2>Distributions</h2>
        <div className="table-scroll">
          <table className="terms">
            <thead>
              <tr>
                <th>Field</th><th>n</th><th>Min</th><th>25th</th><th>Median</th><th>75th</th><th>Max</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(distributions).map(([key, d]) => (
                <tr key={key}>
                  <td>{LABELS[key] ?? key}</td>
                  <td>{d.n}</td>
                  <td>{fmt(d.min)}</td>
                  <td>{fmt(d.p25)}</td>
                  <td>{fmt(d.median)}</td>
                  <td>{fmt(d.p75)}</td>
                  <td>{fmt(d.max)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Reading it plainly: most sampled launches charge a flat low fee with no anti-sniper
          decay, and the median launch permanently locks none of its graduation liquidity. That is
          the crowd a new launch is compared against — percentiles show where a launch sits in
          that crowd, verdicts use fixed thresholds (see Method).
        </p>
      </section>
    </main>
  );
}
