import type { Metadata } from "next";
import { Cinzel } from "next/font/google";
import { Header } from "@/components/Header";
import "./globals.css";

const cinzel = Cinzel({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-display" });

export const metadata: Metadata = {
  metadataBase: new URL("https://argos.verdiktlabs.site"),
  title: "Argos — a hundred eyes on every Meteora launch",
  description:
    "Paste a Meteora DBC launch and get a forensic case file: fees, anti-sniper terms, locked liquidity, graduation progress and holder concentration, scored against a baseline of real launches.",
  openGraph: {
    title: "Argos — a hundred eyes on every Meteora launch",
    description: "Before you buy the launch, open its case file.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cinzel.variable}>
      <body>
        <div className="wrap">
          <Header />
          {children}
          <footer className="footer">
            <span>
              Argos · Built for Meteora Shipmas, Challenge 5 (Ship It), devnet tier. Not financial advice.
            </span>
            <span className="myth">
              When Argos died, Hera set his hundred eyes into her peacock&apos;s tail.
            </span>
          </footer>
        </div>
      </body>
    </html>
  );
}
