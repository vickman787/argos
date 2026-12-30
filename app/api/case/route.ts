import { NextRequest, NextResponse } from "next/server";
import { fetchCase } from "@/lib/chain";
import { parseAddress } from "@/lib/address";
import type { Baseline, Network } from "@/lib/types";
import { baseline } from "@/lib/baseline";
import demoJson from "@/data/demo.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


// Small in-memory cache: public RPCs rate-limit holder reads hard.
const cache = new Map<string, { at: number; body: unknown }>();
const CACHE_MS = 60_000;

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("address") ?? "";
  const parsed = parseAddress(raw);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const networkParam = request.nextUrl.searchParams.get("network");
  const hint: Network | null =
    networkParam === "devnet" ? "devnet" : networkParam === "mainnet" ? "mainnet" : null;

  const cacheKey = `${hint ?? "auto"}:${parsed.address}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return NextResponse.json(hit.body);

  const knownToken =
    parsed.address === demoJson.pool || parsed.address === demoJson.mint
      ? { name: demoJson.name, symbol: demoJson.symbol }
      : null;

  const caseFile = await fetchCase(parsed.address, hint, baseline, knownToken).catch(() => null);
  if (!caseFile) {
    return NextResponse.json(
      {
        error:
          "No Meteora DBC launch found for that address on mainnet or devnet. Check it is a DBC pool address or the token mint of a DBC launch.",
      },
      { status: 404 },
    );
  }
  cache.set(cacheKey, { at: Date.now(), body: caseFile });
  return NextResponse.json(caseFile);
}
