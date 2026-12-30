import { NextResponse } from "next/server";
import { fetchDiscover, type DiscoverResult } from "@/lib/discover";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The index page changes slowly; cache so home never waits on chain reads.
let cache: { at: number; body: DiscoverResult } | null = null;
const CACHE_MS = 300_000;

export async function GET() {
  if (cache && Date.now() - cache.at < CACHE_MS) return NextResponse.json(cache.body);
  try {
    const body = await Promise.race([
      fetchDiscover(8),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("discover timed out")), 15_000),
      ),
    ]);
    cache = { at: Date.now(), body };
    return NextResponse.json(body);
  } catch {
    return NextResponse.json(
      { error: "Launches from the DBC index could not be read right now." },
      { status: 502 },
    );
  }
}
