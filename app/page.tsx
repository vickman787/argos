"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FeatherMark } from "@/components/Logo";
import { DiscoverStrip } from "@/components/DiscoverStrip";
import { parseAddress } from "@/lib/address";
import demo from "@/data/demo.json";
import { baseline } from "@/lib/baseline";

export default function Home() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [network, setNetwork] = useState<"auto" | "mainnet" | "devnet">("auto");
  const [error, setError] = useState<string | null>(null);

  const open = (address: string, net: string) => {
    const parsed = parseAddress(address);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    router.push(`/case?address=${encodeURIComponent(parsed.address)}&network=${net}`);
  };

  return (
    <main>
      <section className="hero">
        <div className="hero-eye" aria-hidden="true">
          <FeatherMark size={340} />
        </div>
        <p className="eyebrow">A hundred eyes on every Meteora launch</p>
        <h1>
          Before you buy the launch, <em>open its case file.</em>
        </h1>
        <p className="subline">
          Paste a Meteora DBC pool or mint. Argos reads the creator, fees, lock and graduation
          terms, and scores them against real launches. No wallet, no signup.
        </p>
      </section>

      <section className="dossier" aria-label="Open a case file">
        <form
          className="search-row"
          onSubmit={(e) => {
            e.preventDefault();
            open(input, network);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="DBC pool address or token mint"
            aria-label="DBC pool address or token mint"
            spellCheck={false}
          />
          <select
            value={network}
            onChange={(e) => setNetwork(e.target.value as typeof network)}
            aria-label="Network"
          >
            <option value="auto">Auto network</option>
            <option value="mainnet">Mainnet</option>
            <option value="devnet">Devnet</option>
          </select>
          <button className="btn" type="submit">
            Open case
          </button>
        </form>
        <div className="chips">
          <span>Try:</span>
          <button className="chip" onClick={() => open(demo.pool, "devnet")}>
            Try the devnet Argos launch
          </button>
          {baseline.example?.pool && (
            <button className="chip ivory" onClick={() => open(baseline.example.pool, "mainnet")}>
              See a mainnet example{baseline.example.symbol ? ` (${baseline.example.symbol})` : ""}
            </button>
          )}
          {baseline.example?.pool && (
            <button
              className="chip ivory"
              onClick={() =>
                router.push(
                  `/compare?a=${demo.pool}&an=devnet&b=${baseline.example.pool}&bn=mainnet`,
                )
              }
            >
              Compare Argos vs {baseline.example.symbol ?? "mainnet example"}
            </button>
          )}
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
      </section>

      <DiscoverStrip />

      <section className="dossier section">
        <h2>What Argos checks</h2>
        <p>
          Every case file scores the launch terms a buyer actually pays for: the anti-sniper fee
          and how fast it decays, the steady trading fee, the creator&apos;s share of fees, how
          much graduation liquidity is permanently locked, where the curve graduates, whether the
          metadata can still change, and how concentrated holders are. Each number is shown next
          to its percentile in a baseline of {baseline.readable} real DBC launches read from Solana
          mainnet.
        </p>
        <p>
          The median sampled launch permanently locks{" "}
          {baseline.distributions.permanentLockedLiquidityPercentage?.median ?? "—"}% of its
          graduation liquidity. The Argos devnet demo locks 100% — open its case and compare.
        </p>
      </section>
    </main>
  );
}
