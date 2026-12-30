import { chromium } from "playwright-core";
import { homedir } from "node:os";
import { join } from "node:path";
const BASE = process.argv[2] || "https://argos.verdiktlabs.site";
const DEVNET_POOL = "CGitrYS3Rio6nkZ2vJEv44GNJeHjAGS1R4oJwptYr3fj";
const FRONK = "5u9PU61hWzur9xmMkhyjxGwXDR1Nbw75Sq6bzcBrb8cX";
const screens: [string, string, string][] = [
  ["home", "/", "Before you buy"],
  ["case", `/case?address=${DEVNET_POOL}&network=devnet`, "TERMS CLEAN"],
  ["compare", `/compare?a=${DEVNET_POOL}&an=devnet&b=${FRONK}&bn=mainnet`, "Safer terms:"],
  ["baseline", "/baseline", "real launches"],
  ["method", "/method", "How Argos scores"],
];
async function main() {
  const browser = await chromium.launch({
    executablePath: join(homedir(), ".cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell"),
  });
  for (const [label, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 1000 }]] as const) {
    const page = await browser.newPage({ viewport });
    for (const [name, path, wait] of screens) {
      const t0 = Date.now();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 60000 });
      let found = true;
      try { await page.waitForSelector(`text=${wait}`, { timeout: 45000 }); } catch { found = false; }
      const m = await page.evaluate(() => {
        const doc = document.documentElement;
        const overflow = doc.scrollWidth - doc.clientWidth;
        const small: string[] = [];
        document.querySelectorAll("a,button,input,select").forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && r.height < 40) small.push(`${el.tagName}:${(el.textContent || "").trim().slice(0, 24)}:${Math.round(r.height)}px`);
        });
        return { overflow, small: small.slice(0, 8) };
      });
      // refresh
      await page.reload({ waitUntil: "domcontentloaded" });
      let refound = true;
      try { await page.waitForSelector(`text=${wait}`, { timeout: 45000 }); } catch { refound = false; }
      console.log(`${label} ${name}: content=${found} refresh=${refound} overflowX=${m.overflow}px smallTargets=[${m.small.join(", ")}] jsErrors=${errors.length} ${Date.now() - t0}ms`);
      page.removeAllListeners("pageerror");
    }
    // keyboard: tab from top on home, check focus visible element
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    const focusTrail: string[] = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      focusTrail.push(await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const s = getComputedStyle(el);
        return `${el.tagName}:${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 20)}:outline=${s.outlineStyle}/${s.outlineWidth}`;
      }));
    }
    console.log(`${label} keyboard tab trail: ${focusTrail.join(" | ")}`);
    // home garbage submit shows error, no navigation
    await page.fill('input[aria-label="DBC pool address or token mint"]', "hello world");
    await page.click('button[type="submit"]');
    await page.waitForTimeout(500);
    console.log(`${label} home garbage: url=${page.url()} alert=${await page.locator('[role="alert"]').count()}`);
    // home URL paste
    await page.fill('input[aria-label="DBC pool address or token mint"]', `https://explorer.solana.com/address/${DEVNET_POOL}?cluster=devnet`);
    await page.click('button[type="submit"]');
    await page.waitForTimeout(1500);
    console.log(`${label} home explorer-URL paste: url=${page.url()}`);
    await page.close();
  }
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
