import { chromium } from "playwright-core";
import { homedir } from "node:os";
import { join } from "node:path";
import demo from "../data/demo.json";

const EXECUTABLE = join(
  homedir(),
  ".cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell",
);
const BASE = process.env.ARGOS_URL || "http://localhost:3107";

const SCREENS: { name: string; path: string; waitFor: string }[] = [
  { name: "home", path: "/", waitFor: "text=Before you buy the launch" },
  { name: "case", path: `/case?address=${demo.pool}&network=devnet`, waitFor: "text=TERMS CLEAN" },
  {
    name: "compare",
    path: `/compare?a=${demo.pool}&an=devnet&b=5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX&bn=mainnet`,
    waitFor: "text=Safer terms:",
  },
  { name: "baseline", path: "/baseline", waitFor: "text=real launches, read from chain" },
  { name: "method", path: "/method", waitFor: "text=How Argos scores a launch" },
];

async function main() {
  const browser = await chromium.launch({ executablePath: EXECUTABLE });
  for (const [device, viewport] of [
    ["desktop", { width: 1440, height: 1000 }],
    ["phone", { width: 390, height: 844 }],
  ] as const) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
    for (const screen of SCREENS) {
      await page.goto(BASE + screen.path, { waitUntil: "networkidle", timeout: 90000 });
      await page.waitForSelector(screen.waitFor, { timeout: 90000 });
      await page.waitForTimeout(600);
      const file = `docs/screenshot-${screen.name}-${device}.png`;
      await page.screenshot({ path: file, fullPage: device === "desktop" });
      console.log(file);
    }
    await page.close();
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
