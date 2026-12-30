import { ImageResponse } from "next/og";

export const alt = "Argos — a hundred eyes on every Meteora launch";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 56,
          padding: "72px 84px",
          background: "linear-gradient(150deg, #0b0e1a 0%, #12172e 55%, #0d1b22 100%)",
          color: "#f2ead8",
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            width: 230,
            height: 310,
            borderRadius: "50%",
            border: "6px solid #2dd4bf",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(45,212,191,0.10)",
          }}
        >
          <div
            style={{
              width: 150,
              height: 220,
              borderRadius: "50%",
              background: "#c9a227",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 78,
                height: 132,
                borderRadius: "50%",
                background: "#2dd4bf",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div style={{ width: 38, height: 72, borderRadius: "50%", background: "#0b0e1a" }} />
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: 92, letterSpacing: 26, fontWeight: 700 }}>ARGOS</div>
          <div style={{ fontSize: 40, lineHeight: 1.3, color: "#b9b3a4", maxWidth: 640 }}>
            A hundred eyes on every Meteora launch
          </div>
          <div style={{ fontSize: 30, color: "#e3bc3f", fontStyle: "italic" }}>
            Before you buy the launch, open its case file.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
