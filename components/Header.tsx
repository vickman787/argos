"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FeatherMark } from "./Logo";

const NAV = [
  { href: "/case", label: "Case file" },
  { href: "/compare", label: "Compare" },
  { href: "/baseline", label: "Baseline" },
  { href: "/method", label: "Method" },
  { href: "/method#proof", label: "Proof" },
];

// Phone bottom nav caps at five items including Home; Proof stays in the header.
const BOTTOM_NAV = [
  { href: "/case", label: "Case" },
  { href: "/compare", label: "Compare" },
  { href: "/baseline", label: "Baseline" },
  { href: "/method", label: "Method" },
];

export function Header() {
  const pathname = usePathname();
  return (
    <>
      <header className="topbar">
        <Link href="/" className="logo" aria-label="Argos home">
          <FeatherMark size={42} />
          <span className="wordmark">ARGOS</span>
        </Link>
        <nav className="main-nav" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={pathname === item.href.split("#")[0] ? "nav-link active" : "nav-link"}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <nav className="bottom-nav" aria-label="Main mobile">
        <Link href="/" className={pathname === "/" ? "bottom-link active" : "bottom-link"}>Home</Link>
        {BOTTOM_NAV.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={pathname === item.href ? "bottom-link active" : "bottom-link"}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
