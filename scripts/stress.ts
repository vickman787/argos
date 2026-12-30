/**
 * Argos purpose stress test. Hits a running Argos (live by default) the way a
 * buyer/judge would: mint vs pool, wrong network, garbage input, non-DBC
 * tokens, compare edge cases, share-card cold render, creator history bounds,
 * and every public route signed-out. Prints pass/fail + timings; exits 1 on
 * any failure. Usage: npx tsx scripts/stress.ts [baseUrl]
 */
const BASE = process.argv[2] || "https://argos.verdiktlabs.site";
const DEVNET_POOL = "CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj";
const DEVNET_MINT = "8t2zf5BTbic7np3gSXeFeoHXA9eusGLX4Vhssn8xnJRL";
const FRONK_POOL = "5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"; // non-DBC mint
const WSOL = "So11111111111111111111111111111111111111112"; // non-DBC mint
const PYUSD = "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo"; // Token-2022 mint, non-DBC
const SERIAL_CREATOR = "FNTHQZxrMfKmhYVw9AV58337LE3t6S99T1M5uq3zR2xV"; // 41 launches

let pass = 0;
let fail = 0;
const rows: string[] = [];

async function check(name: string, fn: () => Promise<string>) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    pass++;
    rows.push(`PASS ${name} (${Date.now() - t0}ms) ${detail}`);
  } catch (err) {
    fail++;
    rows.push(`FAIL ${name} (${Date.now() - t0}ms) ${err instanceof Error ? err.message : err}`);
  }
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function get(path: string) {
  const res = await fetch(BASE + path, { signal: AbortSignal.timeout(60000) });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* html/png */
  }
  return { status: res.status, text, json, type: res.headers.get("content-type") ?? "" };
}

async function main() {
  console.log(`Stress target: ${BASE}\n`);

  // --- Case resolution: pool vs mint, both networks ---
  let fronkMint = "";
  await check("devnet pool input", async () => {
    const r = await get(`/api/case?address=${DEVNET_POOL}&network=devnet`);
    assert(r.status === 200, `status ${r.status}`);
    assert(r.json.summary.pass===7 && r.json.summary.fail===0, JSON.stringify(r.json.summary));
    return `${r.json.summary.pass}/${r.json.summary.warn}/${r.json.summary.fail}`;
  });
  await check("devnet mint input resolves to pool", async () => {
    const r = await get(`/api/case?address=${DEVNET_MINT}&network=devnet`);
    assert(r.status === 200 && r.json.poolAddress === DEVNET_POOL, `status ${r.status}`);
    assert(r.json.inputKind === "mint", r.json.inputKind);
    return "inputKind=mint";
  });
  await check("mainnet pool input (Fronk)", async () => {
    const r = await get(`/api/case?address=${FRONK_POOL}&network=mainnet`);
    assert(r.status === 200, `status ${r.status}`);
    fronkMint = r.json.baseMint;
    return `${r.json.tokenSymbol} ${r.json.summary.pass}/${r.json.summary.warn}/${r.json.summary.fail} mint=${fronkMint.slice(0, 6)}…`;
  });
  await check("mainnet mint input resolves to pool", async () => {
    assert(fronkMint, "no fronk mint from previous check");
    const r = await get(`/api/case?address=${fronkMint}&network=mainnet`);
    assert(r.status === 200 && r.json.poolAddress === FRONK_POOL, `status ${r.status} pool=${r.json?.poolAddress}`);
    return "inputKind=" + r.json.inputKind;
  });
  await check("auto network finds devnet pool", async () => {
    const r = await get(`/api/case?address=${DEVNET_POOL}`);
    assert(r.status === 200 && r.json.network === "devnet", `status ${r.status} net=${r.json?.network}`);
    return "network=devnet";
  });
  await check("wrong-network hint still resolves (devnet pool, mainnet hint)", async () => {
    const r = await get(`/api/case?address=${DEVNET_POOL}&network=mainnet`);
    assert(r.status === 200 && r.json.network === "devnet", `status ${r.status} net=${r.json?.network}`);
    return "fell through to devnet";
  });
  await check("wrong-network hint still resolves (Fronk, devnet hint)", async () => {
    const r = await get(`/api/case?address=${FRONK_POOL}&network=devnet`);
    assert(r.status === 200 && r.json.network === "mainnet", `status ${r.status} net=${r.json?.network}`);
    return "fell through to mainnet";
  });
  await check("whitespace-padded address accepted", async () => {
    const r = await get(`/api/case?address=${encodeURIComponent("  " + DEVNET_POOL + "  ")}&network=devnet`);
    assert(r.status === 200, `status ${r.status}`);
    return "trimmed";
  });

  // --- Garbage input: plain errors, never 500 ---
  for (const [label, raw] of [
    ["empty", ""],
    ["whitespace only", "   "],
    ["garbage text", "hello world"],
    ["pasted tx signature (88 chars)", "4Gv1634xHHFx2Ktsy7CLe2ZqtBrpzA7epzgG3vmLU7cnduhV2uxMiWJtzT9jES1jJrJXkERDN5MozXUuLnKyjFJX"],
    ["too short", "abc123"],
    ["invalid base58 chars (0OIl)", "0OIl".repeat(10)],
    ["sql-ish injection", "'; DROP TABLE pools; --"],
  ] as const) {
    await check(`garbage input: ${label}`, async () => {
      const r = await get(`/api/case?address=${encodeURIComponent(raw)}`);
      assert(r.status === 400, `status ${r.status}`);
      assert(typeof r.json?.error === "string" && r.json.error.length > 10, "no plain error");
      return r.json.error.slice(0, 60) + "…";
    });
  }

  await check("pasted explorer URL extracts address", async () => {
    const r = await get(`/api/case?address=${encodeURIComponent(`https://explorer.solana.com/address/${DEVNET_POOL}?cluster=devnet`)}&network=devnet`);
    assert(r.status === 200 && r.json.poolAddress === DEVNET_POOL, `status ${r.status}`);
    return "extracted";
  });
  await check("pasted tx URL does not slice a fake address", async () => {
    const sig = "4Gv1634xHHFx2Ktsy7CLe2ZqtBrpzA7epzgG3vmLU7cnduhV2uxMiWJtzT9jES1jJrJXkERDN5MozXUuLnKyjFJX";
    const r = await get(`/api/case?address=${encodeURIComponent(`https://explorer.solana.com/tx/${sig}?cluster=devnet`)}`);
    assert(r.status === 400, `status ${r.status}`);
    return "plain 400";
  });
  await check("discover strip API bounded", async () => {
    const t0 = Date.now();
    const r = await get(`/api/discover`);
    assert(r.status === 200, `status ${r.status}`);
    assert(Array.isArray(r.json.launches) && r.json.launches.length > 0 && r.json.launches.length <= 8, `n=${r.json.launches?.length}`);
    assert(Date.now() - t0 < 15000, "over 15s");
    return `${r.json.launches.length} launches, index total ${r.json.indexTotal}`;
  });

  // --- Non-DBC tokens: plain 404, bounded time ---
  for (const [label, mint] of [
    ["USDC mint", USDC],
    ["wSOL mint", WSOL],
    ["PYUSD Token-2022 mint", PYUSD],
  ] as const) {
    await check(`non-DBC token: ${label}`, async () => {
      const t0 = Date.now();
      const r = await get(`/api/case?address=${mint}&network=mainnet`);
      assert(r.status === 404, `status ${r.status}`);
      assert(/No Meteora DBC launch/.test(r.json?.error ?? ""), r.json?.error);
      assert(Date.now() - t0 < 30000, "took over 30s");
      return "plain 404";
    });
  }
  await check("random valid-shaped address (no account)", async () => {
    const r = await get(`/api/case?address=11111111111111111111111111111111&network=mainnet`);
    assert(r.status === 404, `status ${r.status}`);
    return "plain 404";
  });

  // --- Compare edge cases (page renders; per-side errors client-side) ---
  await check("compare preset page", async () => {
    const r = await get(`/compare?a=${DEVNET_POOL}&an=devnet&b=${FRONK_POOL}&bn=mainnet`);
    assert(r.status === 200, `status ${r.status}`);
    assert(r.text.includes("vs"), "no vs title");
    return "200";
  });
  await check("compare same address both sides", async () => {
    const r = await get(`/compare?a=${DEVNET_POOL}&an=devnet&b=${DEVNET_POOL}&bn=devnet`);
    assert(r.status === 200, `status ${r.status}`);
    return "200, no crash";
  });
  await check("compare one bad side still renders page", async () => {
    const r = await get(`/compare?a=garbage&an=mainnet&b=${FRONK_POOL}&bn=mainnet`);
    assert(r.status === 200, `status ${r.status}`);
    return "200";
  });
  await check("compare empty params renders preset", async () => {
    const r = await get(`/compare`);
    assert(r.status === 200, `status ${r.status}`);
    return "200";
  });

  // --- Share card ---
  await check("share card devnet PNG", async () => {
    const r = await get(`/api/share-card?address=${DEVNET_POOL}&network=devnet`);
    assert(r.status === 200 && r.type.includes("image/png"), `status ${r.status} type ${r.type}`);
    return `${Math.round(r.text.length / 1024)}KB`;
  });
  await check("share card garbage address does not 500", async () => {
    const r = await get(`/api/share-card?address=garbage`);
    assert(r.status < 500, `status ${r.status}`);
    return `status ${r.status}`;
  });
  await check("share card non-DBC mint does not 500", async () => {
    const r = await get(`/api/share-card?address=${USDC}&network=mainnet`);
    assert(r.status < 500, `status ${r.status}`);
    return `status ${r.status}`;
  });

  // --- Creator history bounds ---
  await check("creator history serial creator (41 launches)", async () => {
    const r = await get(`/api/creator?creator=${SERIAL_CREATOR}&network=mainnet`);
    assert(r.status === 200, `status ${r.status}`);
    assert(r.json.totalFound >= 41, `totalFound ${r.json.totalFound}`);
    assert(r.json.shown.length <= 10, `shown ${r.json.shown.length}`);
    return `total=${r.json.totalFound} shown=${r.json.shown.length} graduated=${r.json.graduated}`;
  });
  await check("creator history devnet demo creator (1 launch)", async () => {
    const r = await get(
      `/api/creator?creator=66z5w1tzcjCGRXipHFWqr8BSUfUmZvHA27WbaZzJXkug&network=devnet&pool=${DEVNET_POOL}`,
    );
    assert(r.status === 200 && r.json.totalFound === 1, `status ${r.status} total=${r.json?.totalFound}`);
    return "total=1";
  });
  await check("creator history garbage creator", async () => {
    const r = await get(`/api/creator?creator=garbage`);
    assert(r.status === 400, `status ${r.status}`);
    return "400 plain error";
  });
  await check("creator history unknown wallet bounded", async () => {
    const t0 = Date.now();
    const r = await get(`/api/creator?creator=${USDC}&network=mainnet`);
    assert(r.status === 200 && r.json.totalFound === 0, `status ${r.status} total=${r.json?.totalFound}`);
    assert(Date.now() - t0 < 30000, "over 30s");
    return "total=0";
  });

  // --- Public routes signed-out ---
  for (const path of ["/", "/baseline", "/method", "/manifest.webmanifest", "/icon.svg", "/opengraph-image", "/api/baseline"]) {
    await check(`route ${path}`, async () => {
      const r = await get(path);
      assert(r.status === 200, `status ${r.status}`);
      return r.type.split(";")[0];
    });
  }
  await check("case page deep link", async () => {
    const r = await get(`/case?address=${DEVNET_POOL}&network=devnet`);
    assert(r.status === 200, `status ${r.status}`);
    assert(r.text.includes("og:image"), "no og:image");
    return "200 + og:image";
  });
  await check("case page garbage address renders, no 500", async () => {
    const r = await get(`/case?address=garbage`);
    assert(r.status === 200, `status ${r.status}`);
    return "200";
  });
  await check("unknown route 404s cleanly", async () => {
    const r = await get(`/no-such-screen`);
    assert(r.status === 404, `status ${r.status}`);
    return "404";
  });

  console.log(rows.join("\n"));
  console.log(`\n${pass} pass / ${fail} fail`);
  if (fail > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
