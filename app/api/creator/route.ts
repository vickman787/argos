import { NextRequest, NextResponse } from "next/server";
import { parseAddress } from "@/lib/address";
import { networkHint } from "@/lib/getCase";
import { fetchCreatorHistory } from "@/lib/creatorHistory";
import type { CreatorHistory } from "@/lib/creator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Creator history is heavier than a single case read; cache a few minutes.
const cache = new Map<string, { at: number; body: CreatorHistory }>();
const CACHE_MS = 300_000;

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("creator") ?? "";
  const parsed = parseAddress(raw);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const network = networkHint(request.nextUrl.searchParams.get("network")) ?? "mainnet";
  const currentPool = request.nextUrl.searchParams.get("pool");

  const key = `${network}:${parsed.address}:${currentPool ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return NextResponse.json(hit.body);

  try {
    // Shared launchpad wallets can hold 200k+ pools; bound the read so the
    // case file (which loads this separately) is never held hostage.
    const history = await Promise.race([
      fetchCreatorHistory(network, parsed.address, currentPool),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("creator history timed out")), 25_000),
      ),
    ]);
    cache.set(key, { at: Date.now(), body: history });
    return NextResponse.json(history);
  } catch {
    return NextResponse.json(
      { error: "Creator history could not be read from chain right now. Try again in a minute." },
      { status: 502 },
    );
  }
}
