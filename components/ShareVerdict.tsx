"use client";

import { useState } from "react";
import type { CaseFile } from "@/lib/types";
import { caseUrl, shareCardUrl, shareText } from "@/lib/share";

function CopyButton({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="chip ivory"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => undefined);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

/** Share the verdict: copy link, copy post text, download the card. Nothing auto-posts. */
export function ShareVerdict({ caseFile }: { caseFile: CaseFile }) {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://argos.verdiktlabs.site";
  const cardPath = `/api/share-card?address=${caseFile.poolAddress}&network=${caseFile.network}`;
  return (
    <section className="dossier section share-verdict" aria-label="Share this verdict">
      <h2>Share this verdict</h2>
      <p>
        The card below is generated from this case file — stamp, counts and headline terms,
        read from chain. Copy the link or post text, or download the card image. Argos never
        posts for you.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="share-card-preview"
        src={cardPath}
        alt={`Argos verdict card for ${caseFile.tokenName ?? "this launch"}`}
        width={1200}
        height={630}
        loading="lazy"
      />
      <div className="chips">
        <CopyButton label="Copy case link" text={caseUrl(caseFile, origin)} />
        <CopyButton label="Copy post text" text={shareText(caseFile, origin)} />
        <a className="chip" href={shareCardUrl(caseFile, origin)} download>
          Download card image
        </a>
      </div>
    </section>
  );
}
