import { Connection, PublicKey } from "@solana/web3.js";
import { DynamicBondingCurveClient } from "@meteora-ag/dynamic-bonding-curve-sdk";
import { RPC_URLS, datapiLookup, extractFields } from "./chain";
import { buildFindings, summarize } from "./scoring";
import { median, type CreatorHistory, type CreatorLaunch } from "./creator";
import type { Network } from "./types";
import demoJson from "@/data/demo.json";

/**
 * Creator history, read straight from chain.
 *
 * Meteora's DBC index (dbc.datapi.meteora.ag/pools) has no creator filter:
 * verified live 2026-12-30, `query=<creator>` returns 0 and a `creator=`
 * parameter is ignored. So Argos asks the DBC program itself:
 * getProgramAccounts with memcmp filters on the VirtualPool discriminator
 * (offset 0) and the creator pubkey (offset 104). Offsets verified against
 * known pool accounts on mainnet and devnet 2026-12-30 (config at 72,
 * creator at 104, baseMint at 136, activationPoint at 296, isMigrated at 305).
 * The count is complete for pools that still exist on-chain; nothing is
 * sampled or extrapolated.
 */
const DBC_PROGRAM = new PublicKey("dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN");
const VIRTUAL_POOL_DISCRIMINATOR = "cmrfVvtHrjd"; // base58, same on mainnet + devnet
const CREATOR_OFFSET = 104;
const SHOW = 10;
/** Above this many pools, per-pool aggregates are not computed (shared launchpad wallets can hold 200k+). */
const AGGREGATE_CAP = 500;
/** Median lock needs every config read; only computed at or below this count. */
const MEDIAN_CAP = 50;

interface PoolMeta {
  poolAddress: string;
  configAddress: string;
  activationPoint: number;
  isMigrated: boolean;
}

async function batchMeta(connection: Connection, poolAddresses: string[]): Promise<PoolMeta[]> {
  const metas: PoolMeta[] = [];
  for (let i = 0; i < poolAddresses.length; i += 100) {
    const chunk = poolAddresses.slice(i, i + 100);
    const infos = await connection.getMultipleAccountsInfo(
      chunk.map((a) => new PublicKey(a)),
      // Slice from config (72) through isMigrated (305): 234 bytes.
      { commitment: "confirmed", dataSlice: { offset: 72, length: 234 } },
    );
    infos.forEach((info, j) => {
      if (!info || info.data.length < 234) return;
      metas.push({
        poolAddress: chunk[j],
        configAddress: new PublicKey(info.data.subarray(0, 32)).toBase58(),
        activationPoint: Number(info.data.readBigUInt64LE(224)),
        isMigrated: info.data[233] === 1,
      });
    });
  }
  return metas;
}

export async function fetchCreatorHistory(
  network: Network,
  creator: string,
  currentPool: string | null,
): Promise<CreatorHistory> {
  const connection = new Connection(RPC_URLS[network], "confirmed");
  const accounts = await connection.getProgramAccounts(DBC_PROGRAM, {
    dataSlice: { offset: 0, length: 0 },
    filters: [
      { memcmp: { offset: 0, bytes: VIRTUAL_POOL_DISCRIMINATOR } },
      { memcmp: { offset: CREATOR_OFFSET, bytes: creator } },
    ],
  });
  const poolAddresses = accounts.map((a) => a.pubkey.toBase58());
  const totalFound = poolAddresses.length;

  let graduated: number | null = null;
  let ordering: CreatorHistory["ordering"] = "index-order";
  let shownAddresses = poolAddresses.slice(0, SHOW);
  // Always surface the launch being viewed, even if it is not in the first page.
  if (currentPool && poolAddresses.includes(currentPool) && !shownAddresses.includes(currentPool)) {
    shownAddresses = [currentPool, ...shownAddresses.slice(0, SHOW - 1)];
  }

  let medianLockPercentage: number | null = null;
  let medianLockSample = 0;

  if (totalFound > 0 && totalFound <= AGGREGATE_CAP) {
    const metas = await batchMeta(connection, poolAddresses);
    graduated = metas.filter((m) => m.isMigrated).length;
    ordering = "activation-desc";
    const sorted = [...metas].sort((a, b) => b.activationPoint - a.activationPoint);
    shownAddresses = sorted.slice(0, SHOW).map((m) => m.poolAddress);
    if (currentPool && poolAddresses.includes(currentPool) && !shownAddresses.includes(currentPool)) {
      shownAddresses = [currentPool, ...shownAddresses.slice(0, SHOW - 1)];
    }

    if (totalFound <= MEDIAN_CAP) {
      const client = new DynamicBondingCurveClient(connection, "confirmed");
      const configAddresses = [...new Set(metas.map((m) => m.configAddress))];
      const locks: number[] = [];
      await Promise.all(
        configAddresses.map(async (configAddress) => {
          const config = await client.state
            .getPoolConfig(new PublicKey(configAddress))
            .catch(() => null);
          if (!config) return;
          const partner = Number(config.partnerPermanentLockedLiquidityPercentage ?? NaN);
          const creatorLocked = Number(config.creatorPermanentLockedLiquidityPercentage ?? NaN);
          if (Number.isFinite(partner) && Number.isFinite(creatorLocked)) {
            const count = metas.filter((m) => m.configAddress === configAddress).length;
            for (let i = 0; i < count; i++) locks.push(partner + creatorLocked);
          }
        }),
      );
      medianLockPercentage = median(locks);
      medianLockSample = locks.length;
    }
  }

  const client = new DynamicBondingCurveClient(connection, "confirmed");
  const shown: CreatorLaunch[] = await Promise.all(
    shownAddresses.map(async (poolAddress) => {
      const launch: CreatorLaunch = {
        poolAddress,
        baseMint: null,
        tokenName: null,
        tokenSymbol: null,
        isMigrated: null,
        permanentLockedLiquidityPercentage: null,
        summary: null,
        isCurrent: poolAddress === currentPool,
      };
      try {
        const pool = await client.state.getPool(new PublicKey(poolAddress));
        const ps = pool?.poolState;
        if (ps) {
          launch.baseMint = ps.baseMint.toBase58();
          launch.isMigrated = Boolean(ps.isMigrated);
          const config = await client.state
            .getPoolConfig(ps.config)
            .catch(() => null);
          if (config) {
            const fields = extractFields(ps, config, 9, "SOL");
            launch.permanentLockedLiquidityPercentage =
              fields.permanentLockedLiquidityPercentage;
            const s = summarize(buildFindings(fields, null));
            launch.summary = { pass: s.pass, warn: s.warn, fail: s.fail };
          }
        }
      } catch {
        /* unreadable pool stays listed with nulls, never guessed */
      }
      if (network === "devnet" && poolAddress === demoJson.pool) {
        launch.tokenName = demoJson.name;
        launch.tokenSymbol = demoJson.symbol;
      } else if (network === "mainnet") {
        const indexed = await datapiLookup(poolAddress).catch(() => null);
        if (indexed) {
          launch.tokenName = indexed.token_x.name;
          launch.tokenSymbol = indexed.token_x.symbol;
        }
      }
      return launch;
    }),
  );

  const method =
    "Verdict counts in this table come from config terms only; holder concentration is excluded. " +
    (totalFound <= AGGREGATE_CAP
      ? `Counted on-chain: every DBC pool account whose creator field is this wallet (${network}). ` +
        `Shown ${shown.length} of ${totalFound}, most recent first by activation point.` +
        (totalFound > MEDIAN_CAP
          ? ` Median lock not computed above ${MEDIAN_CAP} launches.`
          : "")
      : `Counted on-chain: every DBC pool account whose creator field is this wallet (${network}). ` +
        `This wallet created ${totalFound.toLocaleString("en-US")} pools — a shared launchpad-scale creator — ` +
        `so Argos shows the first ${shown.length} returned and does not compute graduated or median-lock aggregates.`);

  return {
    network,
    creator,
    totalFound,
    shown,
    graduated,
    medianLockPercentage,
    medianLockSample,
    ordering,
    method,
    readAt: new Date().toISOString(),
  };
}
