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
