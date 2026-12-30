import Link from "next/link";
import demo from "@/data/demo.json";
import { baseline } from "@/lib/baseline";

export default function MethodPage() {
  const p = demo.preset;
  return (
    <main>
      <p className="eyebrow">Method &amp; Proof</p>
      <h1 className="page-title">How Argos scores a launch.</h1>
      <p className="subline">
        Fixed thresholds, published here. Baseline percentiles are context and never change a
        verdict.
      </p>

      <section className="dossier section">
        <h2>Scoring rules</h2>
        <div className="table-scroll">
          <table className="terms">
            <thead>
              <tr><th>Check</th><th>Pass</th><th>Warn</th><th>Red flag</th></tr>
            </thead>
            <tbody>
              <tr><td>Anti-sniper starting fee (scheduler)</td><td>≥ 10%</td><td>3–10%</td><td>&lt; 3%</td></tr>
              <tr><td>Flat fee (no scheduler)</td><td>≤ 2%</td><td>2–5%</td><td>&gt; 5%</td></tr>
              <tr><td>Steady fee after decay</td><td>≤ 2%</td><td>2–5%</td><td>&gt; 5%</td></tr>
              <tr><td>Creator share of trading fees</td><td>≤ 50%</td><td>50–80%</td><td>&gt; 80%</td></tr>
              <tr><td>Permanent locked liquidity</td><td>≥ 50%</td><td>10–50%</td><td>&lt; 10%</td></tr>
              <tr><td>Graduation target</td><td>DAMM v2</td><td>DAMM v1</td><td>—</td></tr>
              <tr><td>Metadata authority</td><td>Immutable</td><td>Mutable</td><td>—</td></tr>
              <tr><td>Top 10 holders (excl. curve vault)</td><td>≤ 30%</td><td>30–60%</td><td>&gt; 60%</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          Holder concentration is not scored after graduation, because the largest account is then
          usually the migrated pool vault. When a field cannot be read on-chain, the case file says
          &ldquo;not readable&rdquo; instead of guessing. Baseline method and dataset are on the{" "}
          <Link href="/baseline">Baseline page</Link> ({baseline.readable} readable launches).
        </p>
      </section>

      <section className="dossier section">
        <h2>Honest limits</h2>
        <ul>
          <li>Argos reads launch terms. It cannot tell you whether a token will go up, or whether a creator is honest off-chain.</li>
          <li>Creator history counts every DBC pool whose creator field is that one wallet, read from the DBC program accounts (Meteora&apos;s index has no creator filter). It cannot see the creator&apos;s other wallets. Above 500 pools, graduated and median-lock aggregates are withheld rather than estimated.</li>
          <li>The shareable verdict card is generated from the same case read as the page. Copying post text never posts anything.</li>
          <li>Compare marks the safer side per term and names an overall safer side only when term wins or red-flag counts support it. Tied and not-readable terms are labelled, and safer terms are not a buy signal.</li>
          <li>Holder concentration races two retry-free reads (largest accounts and a token-account scan, curve vault excluded) inside a few seconds. Public RPCs rate-limit that call and the public devnet RPC cannot scan SPL Token accounts, so some launches honestly show &ldquo;not readable&rdquo; and that check is not scored. A provider RPC makes it reliable.</li>
          <li>The baseline is a cross-section of indexed launches, not only recent ones, and most sampled launches are inactive.</li>
          <li>A clean stamp means the terms pass these checks. It is not a promise the token is a good buy.</li>
        </ul>
      </section>

      <section className="dossier section" id="proof">
        <h2>Proof: the Argos devnet launch</h2>
        <p>
          Argos launched its own demo token on Solana devnet through Meteora DBC, then opened its
          own case file. Devnet only — the token has no value and no mainnet funds were spent.
        </p>
        <div className="table-scroll">
          <table className="terms">
            <tbody>
              <tr><td>Token</td><td>{demo.name} ({demo.symbol}), {p.totalTokenSupply.toLocaleString("en-US")} supply, {p.tokenDecimals} decimals, {p.tokenAuthority} metadata</td></tr>
              <tr><td>Pool</td><td><a href={demo.explorer.pool} target="_blank" rel="noreferrer">{demo.pool}</a></td></tr>
              <tr><td>Mint</td><td><a href={demo.explorer.mint} target="_blank" rel="noreferrer">{demo.mint}</a></td></tr>
              <tr><td>Config</td><td>{demo.config}</td></tr>
              <tr><td>Create config tx</td><td><a href={demo.explorer.configTx} target="_blank" rel="noreferrer">{demo.configTx}</a></td></tr>
              <tr><td>Create pool tx</td><td><a href={demo.explorer.poolTx} target="_blank" rel="noreferrer">{demo.poolTx}</a></td></tr>
              <tr><td>First buy tx ({p.buySol} devnet SOL)</td><td><a href={demo.explorer.buyTx} target="_blank" rel="noreferrer">{demo.buyTx}</a></td></tr>
              <tr>
                <td>Safe preset</td>
                <td>
                  Anti-sniper fee {p.feeScheduler.startingFeeBps / 100}% → {p.feeScheduler.endingFeeBps / 100}%{" "}
                  exponential over {p.feeScheduler.totalDurationSeconds}s, dynamic fee on, creator fee
                  share {p.creatorTradingFeePercentage}%, liquidity {p.liquidity.partnerPermanentLocked}% +{" "}
                  {p.liquidity.creatorPermanentLocked}% permanently locked, graduates to {p.migrationTarget}.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          <Link href={`/case?address=${demo.pool}&network=devnet`}>Open the Argos case file</Link> and
          check every number against the explorer links above.
        </p>
      </section>
    </main>
  );
}
