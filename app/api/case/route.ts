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
  let caseFile;
  try {
    caseFile = await getCaseCached(parsed.address, hint);
  } catch {
    return NextResponse.json(
      { error: "Argos could not read that launch from chain in time. Try again in a minute." },
      { status: 502 },
    );
  }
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
