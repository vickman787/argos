import { NextResponse } from "next/server";
import { baseline } from "@/lib/baseline";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(baseline, {
    headers: { "Content-Disposition": 'attachment; filename="argos-baseline.json"' },
  });
}
