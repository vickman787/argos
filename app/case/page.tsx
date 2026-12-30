import { Suspense } from "react";
import type { Metadata } from "next";
import { CaseView } from "@/components/CaseView";
import { parseAddress } from "@/lib/address";
import { getCaseCached, networkHint } from "@/lib/getCase";
import { shareCardUrl, stampText } from "@/lib/share";
import demo from "@/data/demo.json";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ address?: string; network?: string }>;

/** Per-case metadata: the share card is the og:image, so a pasted case link carries its verdict. */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const params = await searchParams;
  const parsed = parseAddress(params.address ?? demo.pool);
  if (!parsed.ok) return { title: "Argos case file" };
  const hint = networkHint(params.network ?? "devnet");
  const caseFile = await getCaseCached(parsed.address, hint).catch(() => null);
  if (!caseFile) return { title: "Argos case file" };

  const name = caseFile.tokenSymbol
    ? `${caseFile.tokenName ?? caseFile.tokenSymbol} (${caseFile.tokenSymbol})`
    : (caseFile.tokenName ?? "Meteora DBC launch");
  const title = `${name} — ${stampText(caseFile)} | Argos case file`;
  const description =
    `${caseFile.summary.pass} pass / ${caseFile.summary.warn} warn / ${caseFile.summary.fail} red flags. ` +
    `${caseFile.summary.headline} Scored against ${caseFile.baseline?.n ?? 99} real Meteora DBC launches.`;
  const card = shareCardUrl(caseFile);
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: card, width: 1200, height: 630, alt: `Argos verdict card for ${name}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [card] },
  };
}

export default function CasePage() {
  return (
    <Suspense fallback={<p className="loading">Opening case file…</p>}>
      <CaseView />
    </Suspense>
  );
}
