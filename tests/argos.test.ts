import { describe, expect, it } from "vitest";
import BN from "bn.js";
import { parseAddress, shortAddress } from "../lib/address";
import { buildFindings, distribution, percentileRank, summarize } from "../lib/scoring";
import { extractFields } from "../lib/chain";
import type { CaseFields } from "../lib/types";

const baseFields: CaseFields = {
  startingFeeBps: 5000,
  endingFeeBps: 100,
  feeSchedulerMode: "FeeSchedulerExponential",
  feeSchedulerPeriods: 60,
  feeSchedulerDuration: 300,
  feeSchedulerUnit: "seconds",
  dynamicFeeEnabled: true,
  creatorTradingFeePercentage: 50,
  collectFeeMode: "QuoteToken",
  migrationTarget: "DAMM v2",
  migrationQuoteThreshold: 4.8,
  quoteSymbol: "SOL",
  permanentLockedLiquidityPercentage: 100,
  unlockedLiquidityPercentage: 0,
  partnerLiquidityPercentage: 0,
  creatorLiquidityPercentage: 0,
  partnerPermanentLockedLiquidityPercentage: 50,
  creatorPermanentLockedLiquidityPercentage: 50,
  migrationFeePercentage: 0,
  creatorMigrationFeePercentage: 0,
  poolCreationFeeSol: 0.001,
  tokenUpdateAuthority: "Immutable",
  graduationProgress: 0.001,
  quoteReserve: 0.005,
  isMigrated: false,
  top1HolderPercentage: 0.25,
  top5HolderPercentage: 0.25,
  top10HolderPercentage: 0.25,
  holderAccountsSampled: 20,
};

describe("parseAddress", () => {
  it("accepts a pool address and trims space", () => {
    expect(parseAddress("  CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj ")).toEqual({
      ok: true,
      address: "CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj",
    });
  });
  it("rejects empty input with plain language", () => {
    const result = parseAddress("   ");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Paste");
  });
  it("rejects non-base58 and short input", () => {
    expect(parseAddress("hello world").ok).toBe(false);
    expect(parseAddress("0OIl0OIl0OIl0OIl0OIl0OIl0OIl0OIl").ok).toBe(false);
    expect(parseAddress("abc").ok).toBe(false);
  });
  it("extracts the address from a pasted explorer URL", () => {
    expect(
      parseAddress(
        "https://explorer.solana.com/address/CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj?cluster=devnet",
      ),
    ).toEqual({ ok: true, address: "CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj" });
  });
  it("never slices an address out of a tx signature", () => {
    const sig =
      "4Gv1634xHHFx2Ktsy7CLe2ZqtBrpzA7epzgG3vmLU7cnduhV2uxMiWJtzT9jES1jJrJXkERDN5MozXUuLnKyjFJX";
    expect(parseAddress(sig).ok).toBe(false);
    expect(parseAddress(`https://explorer.solana.com/tx/${sig}?cluster=devnet`).ok).toBe(false);
  });
  it("shortens long addresses", () => {
    expect(shortAddress("CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj")).toBe("CGitrY…tYr3fj");
  });
});

describe("percentileRank and distribution", () => {
  it("ranks against a sample", () => {
    const sample = Array.from({ length: 100 }, (_, i) => i);
    expect(percentileRank(50, sample)).toBe(51);
    expect(percentileRank(0, sample)).toBe(1);
    expect(percentileRank(200, sample)).toBe(100);
  });
  it("returns null for tiny samples", () => {
    expect(percentileRank(5, [1, 2, 3])).toBeNull();
  });
  it("computes quartiles", () => {
    const d = distribution([0, 0, 0, 100, 100]);
    expect(d?.median).toBe(0);
    expect(d?.max).toBe(100);
    expect(distribution([])).toBeNull();
  });
});

describe("buildFindings verdicts", () => {
  it("passes the Argos safe preset", () => {
    const findings = buildFindings(baseFields, null);
    expect(findings.filter((f) => f.verdict === "fail")).toHaveLength(0);
    expect(summarize(findings).fail).toBe(0);
  });
  it("flags zero locked liquidity as a red flag", () => {
    const findings = buildFindings(
      { ...baseFields, permanentLockedLiquidityPercentage: 0, unlockedLiquidityPercentage: 89 },
      null,
    );
    expect(findings.find((f) => f.id === "locked-liquidity")?.verdict).toBe("fail");
    expect(summarize(findings).headline).toContain("red flag");
  });
  it("warns on a high creator cut and mutable metadata", () => {
    const findings = buildFindings(
      { ...baseFields, creatorTradingFeePercentage: 100, tokenUpdateAuthority: "CreatorUpdateAuthority" },
      null,
    );
    expect(findings.find((f) => f.id === "creator-cut")?.verdict).toBe("fail");
    expect(findings.find((f) => f.id === "authority")?.verdict).toBe("warn");
  });
  it("scores a flat high fee as fail and flat low fee as pass", () => {
    const flat = { ...baseFields, feeSchedulerPeriods: 0, endingFeeBps: 2500, startingFeeBps: 2500 };
    expect(buildFindings(flat, null).find((f) => f.id === "fee-scheduler")?.verdict).toBe("fail");
    const cheap = { ...flat, startingFeeBps: 25, endingFeeBps: 25 };
    expect(buildFindings(cheap, null).find((f) => f.id === "fee-scheduler")?.verdict).toBe("pass");
  });
  it("does not score holder concentration after graduation", () => {
    const findings = buildFindings(
      { ...baseFields, isMigrated: true, top10HolderPercentage: 99.9 },
      null,
    );
    expect(findings.find((f) => f.id === "holders")?.verdict).toBe("info");
  });
  it("shows not readable instead of guessing missing fields", () => {
    const findings = buildFindings(
      { ...baseFields, startingFeeBps: null, top10HolderPercentage: null },
      null,
    );
    expect(findings.find((f) => f.id === "fee-scheduler")?.value).toBe("not readable");
    expect(findings.find((f) => f.id === "holders")?.verdict).toBe("info");
  });
});

describe("extractFields", () => {
  it("reads config terms and computes graduation progress", () => {
    const poolState = { quoteReserve: new BN(5_000_000), isMigrated: 0 };
    const config = {
      poolFees: {
        baseFee: {
          cliffFeeNumerator: new BN(500_000_000),
          firstFactor: 60,
          secondFactor: new BN(5),
          thirdFactor: new BN(631),
          baseFeeMode: 1,
        },
        dynamicFee: { initialized: 1 },
      },
      activationType: 1,
      creatorTradingFeePercentage: 50,
      collectFeeMode: 0,
      migrationOption: 1,
      partnerPermanentLockedLiquidityPercentage: 50,
      creatorPermanentLockedLiquidityPercentage: 50,
      partnerLiquidityPercentage: 0,
      creatorLiquidityPercentage: 0,
      migrationQuoteThreshold: new BN(4_805_061_467),
      poolCreationFee: new BN(1_000_000),
      tokenUpdateAuthority: 1,
      migrationFeePercentage: 0,
      creatorMigrationFeePercentage: 0,
    };
    const fields = extractFields(poolState, config, 9, "SOL");
    expect(fields.startingFeeBps).toBe(5000);
    expect(fields.endingFeeBps).toBe(100);
    expect(fields.feeSchedulerDuration).toBe(300);
    expect(fields.permanentLockedLiquidityPercentage).toBe(100);
    expect(fields.migrationQuoteThreshold).toBeCloseTo(4.805, 3);
    expect(fields.graduationProgress).toBeCloseTo(0.00104, 4);
    expect(fields.tokenUpdateAuthority).toBe("Immutable");
    expect(fields.dynamicFeeEnabled).toBe(true);
  });
});

import { caseUrl, headlineTerms, shareCardUrl, shareText, stampText } from "../lib/share";
import { creatorSummaryLine, median, type CreatorHistory } from "../lib/creator";
import type { CaseFile } from "../lib/types";

const fakeCase = {
  network: "devnet",
  poolAddress: "CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj",
  tokenName: "Argos",
  tokenSymbol: "ARGOS",
  fields: { ...baseFields },
  findings: buildFindings(baseFields, null),
  summary: { pass: 7, warn: 0, fail: 0, headline: "clean" },
  baseline: { n: 99, sampledAt: "2026-12-30", method: "sample" },
} as unknown as CaseFile;

describe("share verdict", () => {
  it("stamps clean, caution and red from summary counts", () => {
    expect(stampText(fakeCase)).toBe("TERMS CLEAN");
    expect(stampText({ summary: { pass: 5, warn: 1, fail: 0, headline: "" } })).toBe("CAUTION");
    expect(stampText({ summary: { pass: 5, warn: 0, fail: 1, headline: "" } })).toBe("RED FLAGS");
  });
  it("builds case and card URLs on the live origin", () => {
    expect(caseUrl(fakeCase)).toBe(
      "https://argos.verdiktlabs.site/case?address=CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj&network=devnet",
    );
    expect(shareCardUrl(fakeCase)).toContain("/api/share-card?address=CGitrY");
  });
  it("share text carries verdict, counts, lock and link, and never auto-posts", () => {
    const text = shareText(fakeCase);
    expect(text).toContain("TERMS CLEAN");
    expect(text).toContain("7 pass / 0 warn / 0 red flags");
    expect(text).toContain("100%");
    expect(text).toContain("https://argos.verdiktlabs.site/case?");
  });
  it("headline terms are lock, anti-sniper and creator cut from findings", () => {
    const terms = headlineTerms(fakeCase);
    expect(terms.map((t) => t.label)).toEqual([
      "Liquidity locked at graduation",
      "Anti-sniper fee",
      "Creator share of fees",
    ]);
    expect(terms[0].value).toBe("100%");
  });
});

describe("creator history aggregation", () => {
  const history = (over: Partial<CreatorHistory>): CreatorHistory => ({
    network: "mainnet",
    creator: "J4buiCWpnyV1UwdjXDSomp5b2ozUPVCJJoWQmqGkQRLa",
    totalFound: 1,
    shown: [],
    graduated: 1,
    medianLockPercentage: 0,
    medianLockSample: 1,
    ordering: "activation-desc",
    method: "",
    readAt: "",
    ...over,
  });
  it("median handles odd, even and empty", () => {
    expect(median([0, 0, 100])).toBe(0);
    expect(median([0, 100])).toBe(50);
    expect(median([])).toBeNull();
  });
  it("only-launch and zero-launch lines are graceful", () => {
    expect(creatorSummaryLine(history({}))).toContain("Only launch found");
    expect(creatorSummaryLine(history({ totalFound: 0 }))).toContain("No DBC launches");
  });
  it("multi-launch line states total, graduated and median with sample", () => {
    const line = creatorSummaryLine(
      history({ totalFound: 41, graduated: 3, medianLockPercentage: 0, medianLockSample: 41 }),
    );
    expect(line).toContain("41 launches found");
    expect(line).toContain("3 graduated");
    expect(line).toContain("median liquidity locked 0% (across 41 read)");
  });
  it("omits aggregates that were not computed", () => {
    const line = creatorSummaryLine(
      history({ totalFound: 224556, graduated: null, medianLockPercentage: null, medianLockSample: 0 }),
    );
    expect(line).toContain("224556 launches found");
    expect(line).not.toContain("graduated");
    expect(line).not.toContain("median");
  });
});

import { concentrationFromAmounts, readHolderConcentration } from "../lib/holders";

describe("holder concentration", () => {
  it("computes top1/5/10 shares of supply", () => {
    const r = concentrationFromAmounts([50, 25, 10, 5, 5, 5], 100, 6, "largest-accounts");
    expect(r.top1HolderPercentage).toBe(50);
    expect(r.top5HolderPercentage).toBe(95);
    expect(r.top10HolderPercentage).toBe(100);
    expect(r.holderSource).toBe("largest-accounts");
  });
  it("empty amounts or zero supply stay not readable", () => {
    expect(concentrationFromAmounts([], 100, 0, "largest-accounts").holderSource).toBeNull();
    expect(concentrationFromAmounts([1], 0, 1, "largest-accounts").top10HolderPercentage).toBeNull();
  });

  const jsonRes = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("falls back to token-account scan when largest-accounts 429s, excluding the vault", async () => {
    const amount = (ui: number) => {
      const b = Buffer.alloc(8);
      b.writeBigUInt64LE(BigInt(ui * 1e6));
      return b.toString("base64");
    };
    const fakeFetch = (async (_url: string, init: { body: string }) => {
      const { method } = JSON.parse(init.body);
      if (method === "getTokenSupply")
        return jsonRes({ result: { value: { uiAmount: 1000, decimals: 6 } } });
      if (method === "getAccountInfo")
        return jsonRes({ result: { value: { owner: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" } } });
      if (method === "getTokenLargestAccounts")
        return jsonRes({ error: { code: 429, message: "Too many requests" } }, 429);
      if (method === "getProgramAccounts")
        return jsonRes({
          result: [
            { pubkey: "VaultAcct", account: { data: [amount(900), "base64"] } },
            { pubkey: "BuyerAcct", account: { data: [amount(25), "base64"] } },
            { pubkey: "OtherAcct", account: { data: [amount(5), "base64"] } },
          ],
        });
      throw new Error(method);
    }) as typeof fetch;
    const r = await readHolderConcentration({
      rpcUrl: "https://example.invalid",
      mint: "Mint111",
      exclude: ["VaultAcct"],
      budgetMs: 2000,
      fetchFn: fakeFetch,
    });
    expect(r.holderSource).toBe("token-account-scan");
    expect(r.top1HolderPercentage).toBe(2.5);
    expect(r.top10HolderPercentage).toBe(3);
    expect(r.holderAccountsSampled).toBe(3);
  });

  it("returns not readable fast when every route fails, never retries", async () => {
    let calls = 0;
    const fakeFetch = (async (_url: string, init: { body: string }) => {
      calls++;
      const { method } = JSON.parse(init.body);
      if (method === "getTokenSupply")
        return jsonRes({ result: { value: { uiAmount: 1000, decimals: 6 } } });
      if (method === "getAccountInfo")
        return jsonRes({ result: { value: { owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" } } });
      return jsonRes({ error: { code: 429, message: "Too many requests" } }, 429);
    }) as typeof fetch;
    const started = Date.now();
    const r = await readHolderConcentration({
      rpcUrl: "https://example.invalid",
      mint: "Mint222",
      exclude: [],
      budgetMs: 2000,
      fetchFn: fakeFetch,
    });
    expect(r.holderSource).toBeNull();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(calls).toBe(4); // supply + mint info + largest + scan, no retries
  });

  it("honours the budget when RPC hangs", async () => {
    const fakeFetch = ((_url: string, init: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof fetch;
    const started = Date.now();
    const r = await readHolderConcentration({
      rpcUrl: "https://example.invalid",
      mint: "Mint333",
      exclude: [],
      budgetMs: 300,
      fetchFn: fakeFetch,
    });
    expect(r.holderSource).toBeNull();
    expect(Date.now() - started).toBeLessThan(1500);
  });
});

import {
  buildCompareRows,
  compareOverall,
  compareSideError,
  compareUrl,
  parseCompareParams,
  swapCompareParams,
} from "../lib/compare";

describe("compare two launches", () => {
  const fronkLike = {
    ...fakeCase,
    network: "mainnet",
    poolAddress: "5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX",
    tokenName: "Fronk",
    tokenSymbol: "Fronk",
    fields: {
      ...baseFields,
      startingFeeBps: 25,
      endingFeeBps: 25,
      feeSchedulerPeriods: 0,
      creatorTradingFeePercentage: 0,
      permanentLockedLiquidityPercentage: 0,
      unlockedLiquidityPercentage: 89,
      isMigrated: true,
      graduationProgress: 1,
      tokenUpdateAuthority: "CreatorUpdateAuthority",
      top10HolderPercentage: 99.99,
    },
    summary: { pass: 5, warn: 0, fail: 1, headline: "red" },
  } as unknown as CaseFile;
  fronkLike.findings = buildFindings(fronkLike.fields, null);

  const creator = (over: Partial<CreatorHistory>): CreatorHistory => ({
    network: "mainnet",
    creator: "J4buiCWpnyV1UwdjXDSomp5b2ozUPVCJJoWQmqGkQRLa",
    totalFound: 1,
    shown: [],
    graduated: 0,
    medianLockPercentage: 100,
    medianLockSample: 1,
    ordering: "activation-desc",
    method: "",
    readAt: "",
    ...over,
  });

  it("marks the safer side per term, ties and unknowns honestly", () => {
    const rows = buildCompareRows(fakeCase, fronkLike, creator({}), creator({ medianLockPercentage: 0, graduated: 1 }));
    const byId = Object.fromEntries(rows.map((r) => [r.id, r.winner]));
    expect(byId["locked-liquidity"]).toBe("a"); // 100% vs 0%
    expect(byId["anti-sniper"]).toBe("a"); // decaying 50%→1% vs flat 25bps
    expect(byId["steady-fee"]).toBe("b"); // 25bps flat is cheaper than 100bps steady
    expect(byId["creator-cut"]).toBe("b"); // 0% vs 50%
    expect(byId["graduation"]).toBe("b"); // graduated beats on-curve
    expect(byId["metadata"]).toBe("a"); // immutable beats mutable
    expect(byId["holders"]).toBe("a"); // 0.25% vs 99.99%
    expect(byId["creator-history"]).toBe("a"); // median lock 100 vs 0
  });

  it("unknown holder read gets no marker; identical terms tie", () => {
    const unreadable = {
      ...fakeCase,
      fields: { ...baseFields, top10HolderPercentage: null },
    } as unknown as CaseFile;
    unreadable.findings = buildFindings(unreadable.fields, null);
    const rows = buildCompareRows(unreadable, fakeCase);
    expect(rows.find((r) => r.id === "holders")?.winner).toBe("unknown");
    expect(rows.find((r) => r.id === "locked-liquidity")?.winner).toBe("tie");
    expect(rows.find((r) => r.id === "creator-history")?.winner).toBe("unknown");
  });

  it("overall line needs a supported margin and never promises a good buy", () => {
    const rows = buildCompareRows(fakeCase, fronkLike, creator({}), creator({ medianLockPercentage: 0 }));
    const overall = compareOverall(fakeCase, fronkLike, rows);
    expect(overall.winner).toBe("a");
    expect(overall.line).toContain("Safer terms: Argos (ARGOS)");
    expect(overall.line).toContain("not a promise");
    const same = compareOverall(fakeCase, fakeCase, buildCompareRows(fakeCase, fakeCase));
    expect(same.winner).toBe("tie");
    expect(same.line).toContain("Same launch");
  });

  it("close rows produce no clear safer side", () => {
    const near = {
      ...fakeCase,
      poolAddress: "5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX",
      fields: { ...baseFields, permanentLockedLiquidityPercentage: 90 },
      summary: { pass: 7, warn: 0, fail: 0, headline: "clean" },
    } as unknown as CaseFile;
    near.findings = buildFindings(near.fields, null);
    const overall = compareOverall(fakeCase, near, buildCompareRows(fakeCase, near));
    expect(overall.winner).toBe("tie");
    expect(overall.line).toContain("No clear safer side");
  });

  it("URL params round-trip, swap, and per-side errors are plain", () => {
    const p = parseCompareParams({ a: " AAA ", an: "devnet", b: "BBB", bn: "bogus" });
    expect(p).toEqual({ a: "AAA", an: "devnet", b: "BBB", bn: "auto" });
    expect(compareUrl(p)).toBe("/compare?a=AAA&an=devnet&b=BBB&bn=auto");
    expect(swapCompareParams(p)).toEqual({ a: "BBB", an: "auto", b: "AAA", bn: "devnet" });
    expect(compareSideError("hello world")).toContain("does not look like");
    expect(compareSideError("CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj")).toBeNull();
  });
});

describe("compare overall red-flag tiebreak", () => {
  it("tied rows with fewer red flags still names the safer side", () => {
    const rows = [
      { id: "x", label: "x", a: { value: "", percentile: null, note: null }, b: { value: "", percentile: null, note: null }, winner: "a" as const, reason: "" },
      { id: "y", label: "y", a: { value: "", percentile: null, note: null }, b: { value: "", percentile: null, note: null }, winner: "b" as const, reason: "" },
    ];
    const clean = { ...fakeCase } as CaseFile;
    const flagged = {
      ...fakeCase,
      poolAddress: "5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX",
      summary: { pass: 5, warn: 0, fail: 1, headline: "red" },
    } as unknown as CaseFile;
    const overall = compareOverall(clean, flagged, rows);
    expect(overall.winner).toBe("a");
    expect(overall.line).toContain("terms tied 1 to 1");
    expect(overall.line).toContain("fewer red flags");
  });
});
