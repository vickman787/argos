const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;

/** Parse a user-pasted Solana address. Returns the trimmed address or an error message in plain language. */
export function parseAddress(raw: string): { ok: true; address: string } | { ok: false; error: string } {
  const address = raw.trim();
  if (!address) return { ok: false, error: "Paste a DBC pool address or token mint first." };
  if (address.length < 32 || address.length > 44 || !BASE58.test(address)) {
    return {
      ok: false,
      error: "That does not look like a Solana address. Paste the pool address or the token mint (32 to 44 characters, no spaces).",
    };
  }
  return { ok: true, address };
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-6)}` : address;
}
