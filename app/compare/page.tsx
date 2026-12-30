import { Suspense } from "react";
import type { Metadata } from "next";
import { CompareView } from "@/components/CompareView";
import { parseAddress } from "@/lib/address";
import { parseCompareParams } from "@/lib/compare";
import { getCaseCached, networkHint } from "@/lib/getCase";
import { shareCardUrl, stampText } from "@/lib/share";
import demo from "@/data/demo.json";
import { baseline } from "@/lib/baseline";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ a?: string; an?: string; b?: string; bn?: string }>;

/** Per-compare metadata: both names and verdicts in the title, launch A's verdict card as og:image. */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const params = parseCompareParams(await searchParams);
  const aRaw = params.a || demo.pool;
  const bRaw = params.b || baseline.example?.pool || "";
  const aParsed = parseAddress(aRaw);
  const bParsed = parseAddress(bRaw);
  if (!aParsed.ok || !bParsed.ok) return { title: "Compare two launches | Argos" };

  const [caseA, caseB] = await Promise.all([
    getCaseCached(aParsed.address, networkHint(params.an === "auto" ? null : params.an)).catch(() => null),
    getCaseCached(bParsed.address, networkHint(params.bn === "auto" ? null : params.bn)).catch(() => null),
  ]);
  if (!caseA || !caseB) return { title: "Compare two launches | Argos" };

  const name = (c: typeof caseA) =>
    c.tokenSymbol ? `${c.tokenName ?? c.tokenSymbol} (${c.tokenSymbol})` : (c.tokenName ?? "DBC launch");
  const title = `${name(caseA)} vs ${name(caseB)} | Argos compare`;
  const description =
    `${name(caseA)} on ${caseA.network}: ${stampText(caseA)} (${caseA.summary.pass} pass / ${caseA.summary.warn} warn / ${caseA.summary.fail} red flags). ` +
    `${name(caseB)} on ${caseB.network}: ${stampText(caseB)} (${caseB.summary.pass} pass / ${caseB.summary.warn} warn / ${caseB.summary.fail} red flags). ` +
    "Term by term, scored against real Meteora DBC launches.";
  const card = shareCardUrl(caseA);
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: card, width: 1200, height: 630, alt: `Argos verdict card for ${name(caseA)}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [card] },
  };
}

export default function ComparePage() {
  return (
    <Suspense fallback={<p className="loading">Opening both case files…</p>}>
      <CompareView />
    </Suspense>
  );
}
