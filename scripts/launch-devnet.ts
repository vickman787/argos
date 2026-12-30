/**
 * Launch the Argos demo token on Solana DEVNET via Meteora DBC.
 * Devnet only. The payer keypair lives outside the repo and is never printed.
 * Idempotent: state (including config/mint keypairs) is kept outside the repo,
 * public results are written to data/demo.json.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import BN from "bn.js";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, Transaction } from "@solana/web3.js";

/** Send and poll over HTTP. Websocket confirmation is unreliable in this environment. */
async function sendAndPoll(connection: Connection, tx: Transaction, signers: Keypair[]): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    tx.lastValidBlockHeight = lastValidBlockHeight;
    tx.signatures = [];
    tx.sign(...signers);
    const signature = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false });
    for (let i = 0; i < 40; i++) {
      const status = await connection.getSignatureStatus(signature, { searchTransactionHistory: true });
      if (status.value?.err) throw new Error(`tx ${signature} failed: ${JSON.stringify(status.value.err)}`);
      if (status.value?.confirmationStatus === "confirmed" || status.value?.confirmationStatus === "finalized") {
        return signature;
      }
      const height = await connection.getBlockHeight("confirmed");
      if (height > lastValidBlockHeight) break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    console.log(`attempt ${attempt} expired or unconfirmed, retrying with fresh blockhash`);
  }
  throw new Error("transaction did not confirm after 4 attempts");
}
import { NATIVE_MINT } from "@solana/spl-token";
import {
  ActivationType,
  BaseFeeMode,
  CollectFeeMode,
  DammV2BaseFeeMode,
  DammV2DynamicFeeMode,
  DynamicBondingCurveClient,
  MigratedCollectFeeMode,
  MigrationFeeOption,
  MigrationOption,
  SwapMode,
  TokenAuthorityOption,
  TokenDecimal,
  TokenType,
  buildCurveWithMarketCap,
  deriveDbcPoolAddress,
  getSwapQuoteTransferFees,
} from "@meteora-ag/dynamic-bonding-curve-sdk";

const KEYS_DIR = join(homedir(), "workspace", "argos-devnet-keys");
const STATE_PATH = join(KEYS_DIR, "launch-state.json");
const DEMO_PATH = new URL("../data/demo.json", import.meta.url);

export const PRESET = {
  name: "Argos",
  symbol: "ARGOS",
  totalTokenSupply: 1_000_000_000,
  tokenDecimals: 6,
  leftover: 0,
  tokenAuthority: "Immutable",
  initialMarketCapSol: 2,
  migrationMarketCapSol: 20,
  feeScheduler: { startingFeeBps: 5000, endingFeeBps: 100, numberOfPeriod: 60, totalDurationSeconds: 300, mode: "FeeSchedulerExponential" },
  dynamicFeeEnabled: true,
  collectFeeMode: "QuoteToken",
  creatorTradingFeePercentage: 50,
  poolCreationFeeSol: 0.001,
  migrationTarget: "DAMM v2",
  migrationFeeOption: "FixedBps25",
  liquidity: { partnerPermanentLocked: 50, creatorPermanentLocked: 50, partnerUnlocked: 0, creatorUnlocked: 0 },
  buySol: 0.01,
};

interface State {
  configSecret: number[];
  mintSecret: number[];
  configTx?: string;
  poolTx?: string;
  buyTx?: string;
  buyQuote?: { amountInSol: number; minimumAmountOut: string; expectedAmountOut: string };
}

function loadOrCreateState(): State {
  if (existsSync(STATE_PATH)) return JSON.parse(readFileSync(STATE_PATH, "utf8")) as State;
  const state: State = {
    configSecret: Array.from(Keypair.generate().secretKey),
    mintSecret: Array.from(Keypair.generate().secretKey),
  };
  writeFileSync(STATE_PATH, JSON.stringify(state), { mode: 0o600 });
  return state;
}

function saveState(state: State) {
  writeFileSync(STATE_PATH, JSON.stringify(state), { mode: 0o600 });
}

async function main() {
  const payer = Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(readFileSync(join(KEYS_DIR, "devnet-payer.json"), "utf8")) as number[]),
  );
  const state = loadOrCreateState();
  const config = Keypair.fromSecretKey(Uint8Array.from(state.configSecret));
  const baseMint = Keypair.fromSecretKey(Uint8Array.from(state.mintSecret));
  const connection = new Connection(process.env.SOLANA_DEVNET_RPC || "https://api.devnet.solana.com", "confirmed");
  const client = new DynamicBondingCurveClient(connection, "confirmed");
  const pool = deriveDbcPoolAddress(NATIVE_MINT, baseMint.publicKey, config.publicKey);

  console.log("payer", payer.publicKey.toBase58());
  console.log("config", config.publicKey.toBase58());
  console.log("mint", baseMint.publicKey.toBase58());
  console.log("pool", pool.toBase58());
  const balance = await connection.getBalance(payer.publicKey);
  console.log("balance SOL", balance / LAMPORTS_PER_SOL);

  const curveConfig = buildCurveWithMarketCap({
    token: {
      tokenType: TokenType.SPLToken,
      tokenBaseDecimal: TokenDecimal.SIX,
      tokenQuoteDecimal: TokenDecimal.NINE,
      tokenAuthorityOption: TokenAuthorityOption.Immutable,
      totalTokenSupply: PRESET.totalTokenSupply,
      leftover: PRESET.leftover,
    },
    fee: {
      baseFeeParams: {
        baseFeeMode: BaseFeeMode.FeeSchedulerExponential,
        feeSchedulerParam: {
          startingFeeBps: PRESET.feeScheduler.startingFeeBps,
          endingFeeBps: PRESET.feeScheduler.endingFeeBps,
          numberOfPeriod: PRESET.feeScheduler.numberOfPeriod,
          totalDuration: PRESET.feeScheduler.totalDurationSeconds,
        },
      },
      dynamicFeeEnabled: true,
      collectFeeMode: CollectFeeMode.QuoteToken,
      creatorTradingFeePercentage: PRESET.creatorTradingFeePercentage,
      poolCreationFee: PRESET.poolCreationFeeSol,
      enableFirstSwapWithMinFee: false,
    },
    migration: {
      migrationOption: MigrationOption.MET_DAMM_V2,
      migrationFeeOption: MigrationFeeOption.FixedBps25,
      migrationFee: { feePercentage: 0, creatorFeePercentage: 0 },
      migratedPoolFee: {
        collectFeeMode: MigratedCollectFeeMode.QuoteToken,
        dynamicFee: DammV2DynamicFeeMode.Enabled,
        poolFeeBps: 25,
        baseFeeMode: DammV2BaseFeeMode.FeeTimeSchedulerLinear,
      },
    },
    liquidityDistribution: {
      partnerLiquidityPercentage: 0,
      partnerPermanentLockedLiquidityPercentage: 50,
      creatorLiquidityPercentage: 0,
      creatorPermanentLockedLiquidityPercentage: 50,
    },
    lockedVesting: {
      totalLockedVestingAmount: 0,
      numberOfVestingPeriod: 0,
      cliffUnlockAmount: 0,
      totalVestingDuration: 0,
      cliffDurationFromMigrationTime: 0,
    },
    activationType: ActivationType.Timestamp,
    initialMarketCap: PRESET.initialMarketCapSol,
    migrationMarketCap: PRESET.migrationMarketCapSol,
  });
  console.log(
    "migrationQuoteThreshold SOL",
    Number(curveConfig.migrationQuoteThreshold.toString(10)) / LAMPORTS_PER_SOL,
  );

  if (!state.configTx) {
    const tx = await client.partner.createConfig2({
      config: config.publicKey,
      feeClaimer: payer.publicKey,
      leftoverReceiver: payer.publicKey,
      payer: payer.publicKey,
      quoteMint: NATIVE_MINT,
      transferFeeParameters: null,
      ...curveConfig,
    });
    tx.feePayer = payer.publicKey;
    const sim = await connection.simulateTransaction(tx, [payer, config]);
    console.log("createConfig simulation err", sim.value.err, "units", sim.value.unitsConsumed);
    if (sim.value.err) throw new Error(`createConfig simulation failed: ${JSON.stringify(sim.value.err)}`);
    state.configTx = await sendAndPoll(connection, tx, [payer, config]);
    saveState(state);
    console.log("configTx", state.configTx);
  }

  if (!state.poolTx) {
    const tx = await client.creator.createPool({
      baseMint: baseMint.publicKey,
      config: config.publicKey,
      name: PRESET.name,
      symbol: PRESET.symbol,
      uri: "",
      payer: payer.publicKey,
      poolCreator: payer.publicKey,
    });
    tx.feePayer = payer.publicKey;
    const sim = await connection.simulateTransaction(tx, [payer, baseMint]);
    console.log("createPool simulation err", sim.value.err, "units", sim.value.unitsConsumed);
    if (sim.value.err) throw new Error(`createPool simulation failed: ${JSON.stringify(sim.value.err)}`);
    state.poolTx = await sendAndPoll(connection, tx, [payer, baseMint]);
    saveState(state);
    console.log("poolTx", state.poolTx);
  }

  if (!state.buyTx) {
    const poolState = await client.state.getPool(pool);
    const configState = await client.state.getPoolConfig(config.publicKey);
    if (!poolState || !configState) throw new Error("pool/config not readable after creation");
    const transferFees = await getSwapQuoteTransferFees(connection, configState, {
      baseMint: poolState.poolState.baseMint,
    });
    const amountIn = new BN(Math.round(PRESET.buySol * LAMPORTS_PER_SOL));
    const quote = client.pool.swapQuote2({
      virtualPool: poolState,
      config: configState,
      swapBaseForQuote: false,
      swapMode: SwapMode.ExactIn,
      amountIn,
      slippageBps: 500,
      hasReferral: false,
      eligibleForFirstSwapWithMinFee: false,
      currentPoint: new BN(Math.floor(Date.now() / 1000)),
      ...transferFees,
    });
    if (!quote.minimumAmountOut) throw new Error("swap quote returned no minimumAmountOut");
    console.log("buy quote out", quote.outputAmount?.toString(10), "min out", quote.minimumAmountOut.toString(10));
    const tx = await client.pool.swap2({
      owner: payer.publicKey,
      payer: payer.publicKey,
      pool,
      swapBaseForQuote: false,
      swapMode: SwapMode.ExactIn,
      amountIn,
      minimumAmountOut: quote.minimumAmountOut,
      referralTokenAccount: null,
    });
    tx.feePayer = payer.publicKey;
    const sim = await connection.simulateTransaction(tx, [payer]);
    console.log("swap simulation err", sim.value.err, "units", sim.value.unitsConsumed);
    if (sim.value.err) throw new Error(`swap simulation failed: ${JSON.stringify(sim.value.err)}`);
    state.buyTx = await sendAndPoll(connection, tx, [payer]);
    state.buyQuote = {
      amountInSol: PRESET.buySol,
      minimumAmountOut: quote.minimumAmountOut.toString(10),
      expectedAmountOut: quote.outputAmount ? quote.outputAmount.toString(10) : "not reported by SDK quote",
    };
    saveState(state);
    console.log("buyTx", state.buyTx);
  }

  const demo = {
    network: "devnet",
    name: PRESET.name,
    symbol: PRESET.symbol,
    payer: payer.publicKey.toBase58(),
    config: config.publicKey.toBase58(),
    mint: baseMint.publicKey.toBase58(),
    pool: pool.toBase58(),
    configTx: state.configTx,
    poolTx: state.poolTx,
    buyTx: state.buyTx,
    buyQuote: state.buyQuote,
    preset: PRESET,
    launchedAt: new Date().toISOString(),
    explorer: {
      pool: `https://explorer.solana.com/address/${pool.toBase58()}?cluster=devnet`,
      mint: `https://explorer.solana.com/address/${baseMint.publicKey.toBase58()}?cluster=devnet`,
      configTx: `https://explorer.solana.com/tx/${state.configTx}?cluster=devnet`,
      poolTx: `https://explorer.solana.com/tx/${state.poolTx}?cluster=devnet`,
      buyTx: `https://explorer.solana.com/tx/${state.buyTx}?cluster=devnet`,
    },
  };
  writeFileSync(DEMO_PATH, JSON.stringify(demo, null, 2));
  console.log("final balance SOL", (await connection.getBalance(payer.publicKey)) / LAMPORTS_PER_SOL);
  console.log(JSON.stringify(demo, null, 2));
}

main().catch((err) => {
  console.error("LAUNCH FAILED:", err instanceof Error ? err.message : err);
  if (err && typeof err === "object" && "logs" in err) console.error((err as { logs?: string[] }).logs?.join("\n"));
  process.exit(1);
});
