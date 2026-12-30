import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { parseAddress } from "@/lib/address";
import { getCaseCached, networkHint } from "@/lib/getCase";
import { headlineTerms, stampKind, stampText } from "@/lib/share";
import { shortAddress } from "@/lib/address";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STAMP_COLORS = { clean: "#2dd4bf", caution: "#f0b429", red: "#ff6b81" } as const;
const VERDICT_COLORS: Record<string, string> = {
  pass: "#2dd4bf",
  warn: "#f0b429",
  fail: "#ff6b81",
  info: "#b9b3a4",
};

function FeatherEye() {
  return (
    <div
      style={{
        width: 120,
        height: 162,
        borderRadius: "50%",
        border: "5px solid #2dd4bf",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(45,212,191,0.10)",
      }}
    >
      <div
        style={{
          width: 80,
          height: 118,
          borderRadius: "50%",
          background: "#c9a227",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 44,
            height: 72,
            borderRadius: "50%",
            background: "#2dd4bf",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ width: 22, height: 40, borderRadius: "50%", background: "#0b0e1a" }} />
        </div>
      </div>
    </div>
  );
}

/** Per-case shareable verdict card (1200x630). Real case data only. */
export async function GET(request: NextRequest) {
  const parsed = parseAddress(request.nextUrl.searchParams.get("address") ?? "");
  if (!parsed.ok) return new Response(parsed.error, { status: 400 });
  const hint = networkHint(request.nextUrl.searchParams.get("network"));
  const caseFile = await getCaseCached(parsed.address, hint).catch(() => null);
  if (!caseFile) return new Response("No Meteora DBC launch found for that address.", { status: 404 });

  const kind = stampKind(caseFile);
  const stampColor = STAMP_COLORS[kind];
  const terms = headlineTerms(caseFile);
  const name = caseFile.tokenName ?? "Unnamed launch";
  const symbol = caseFile.tokenSymbol ? ` (${caseFile.tokenSymbol})` : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "52px 64px",
          background: "linear-gradient(150deg, #0b0e1a 0%, #12172e 55%, #0d1b22 100%)",
          color: "#f2ead8",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            <FeatherEye />
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 30, letterSpacing: 12, color: "#e3bc3f", fontWeight: 700 }}>
                ARGOS CASE FILE
              </div>
              <div style={{ display: "flex", fontSize: 56, fontWeight: 700, lineHeight: 1.1, maxWidth: 700 }}>
                {name}
                {symbol}
              </div>
              <div style={{ display: "flex", fontSize: 26, color: "#b9b3a4" }}>
                {caseFile.network} · pool {shortAddress(caseFile.poolAddress)} ·{" "}
                {caseFile.fields.isMigrated ? "graduated" : "on bonding curve"}
              </div>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              transform: "rotate(-3deg)",
              border: `4px solid ${stampColor}`,
              borderRadius: 12,
              padding: "14px 22px",
              color: stampColor,
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: 6,
              background: "rgba(11,14,26,0.45)",
            }}
          >
            {stampText(caseFile)}
          </div>
        </div>

        <div style={{ display: "flex", gap: 44, marginTop: 34, fontSize: 28, color: "#b9b3a4" }}>
          <div style={{ display: "flex", gap: 10 }}>
            <span style={{ color: "#f2ead8", fontWeight: 700, fontSize: 36 }}>{caseFile.summary.pass}</span><span>pass</span>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <span style={{ color: "#f2ead8", fontWeight: 700, fontSize: 36 }}>{caseFile.summary.warn}</span><span>warn</span>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <span style={{ color: "#f2ead8", fontWeight: 700, fontSize: 36 }}>{caseFile.summary.fail}</span><span>red flags</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 20, marginTop: 30 }}>
          {terms.map((term) => (
            <div
              key={term.label}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                flex: 1,
                border: "1px solid rgba(201,162,39,0.35)",
                borderRadius: 16,
                padding: "20px 22px",
                background: "rgba(255,255,255,0.045)",
              }}
            >
              <div style={{ fontSize: 21, letterSpacing: 2, color: "#e3bc3f", textTransform: "uppercase" }}>
                {term.label}
              </div>
              <div style={{ fontSize: 34, fontWeight: 700, color: VERDICT_COLORS[term.verdict] ?? "#f2ead8" }}>
                {term.value}
              </div>
              <div style={{ fontSize: 22, color: "#b9b3a4" }}>
                {term.percentile !== null
                  ? `${term.percentile}th percentile vs ${caseFile.baseline?.n ?? 99} real launches`
                  : "no baseline percentile"}
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: "auto",
            fontSize: 25,
            color: "#b9b3a4",
          }}
        >
          <div style={{ display: "flex" }}>A hundred eyes on every Meteora launch</div>
          <div style={{ display: "flex", color: "#e3bc3f" }}>argos.verdiktlabs.site</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "cache-control": "public, max-age=300, s-maxage=300",
        "content-disposition": `inline; filename="argos-verdict-${caseFile.poolAddress.slice(0, 8)}.png"`,
      },
    },
  );
}
