import { NextRequest, NextResponse } from "next/server";
import { parseAddress } from "@/lib/address";
import { getCaseCached, networkHint } from "@/lib/getCase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("address") ?? "";
  const parsed = parseAddress(raw);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const hint = networkHint(request.nextUrl.searchParams.get("network"));
  const caseFile = await getCaseCached(parsed.address, hint);
  if (!caseFile) {
    return NextResponse.json(
      {
        error:
          "No Meteora DBC launch found for that address on mainnet or devnet. Check it is a DBC pool address or the token mint of a DBC launch.",
      },
      { status: 404 },
    );
  }
  return NextResponse.json(caseFile);
}
