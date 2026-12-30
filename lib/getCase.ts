import { CaseTimeoutError, fetchCase } from "./chain";
import { baseline } from "./baseline";
import type { CaseFile, Network } from "./types";
import demoJson from "@/data/demo.json";

// Shared in-memory cache: public RPCs rate-limit holder reads hard, and the
// case API, share card and page metadata all read the same case file.
const cache = new Map<string, { at: number; body: CaseFile }>();
const CACHE_MS = 300_000;
// Cases whose holder read failed are cached briefly so a later view retries
// the read instead of serving "not readable" for the full five minutes.
const CACHE_MS_HOLDER_MISSING = 60_000;

export async function getCaseCached(
  address: string,
  hint: Network | null,
): Promise<CaseFile | null> {
  const key = `${hint ?? "auto"}:${address}`;
  const hit = cache.get(key);
  const ttl = hit?.body.fields.holderSource ? CACHE_MS : CACHE_MS_HOLDER_MISSING;
  if (hit && Date.now() - hit.at < ttl) return hit.body;
  const knownToken =
    address === demoJson.pool || address === demoJson.mint
      ? { name: demoJson.name, symbol: demoJson.symbol }
      : null;
  const caseFile = await fetchCase(address, hint, baseline, knownToken).catch((err) => {
    if (err instanceof CaseTimeoutError) throw err;
    return null;
  });
  if (caseFile) cache.set(key, { at: Date.now(), body: caseFile });
  return caseFile;
}

export function networkHint(value: string | null | undefined): Network | null {
  return value === "devnet" ? "devnet" : value === "mainnet" ? "mainnet" : null;
}
