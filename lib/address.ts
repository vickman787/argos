const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;
// A standalone base58 run of address length, not part of a longer run
// (so an 88-char tx signature never yields a 44-char slice of itself).
const EMBEDDED = /(?<![1-9A-HJ-NP-Za-km-z])([1-9A-HJ-NP-Za-km-z]{32,44})(?![1-9A-HJ-NP-Za-km-z])/;

/** Parse a user-pasted Solana address. Accepts a bare address or a pasted
 * explorer/Meteora URL carrying one. Returns the address or a plain error. */
export function parseAddress(raw: string): { ok: true; address: string } | { ok: false; error: string } {
  const input = raw.trim();
  if (!input) return { ok: false, error: "Paste a DBC pool address or token mint first." };
  if (input.length >= 32 && input.length <= 44 && BASE58.test(input)) {
    return { ok: true, address: input };
  }
  // Pasted link (explorer, Meteora, Solscan…): pull the address out of it.
  if (input.includes("/") || input.includes(":")) {
    const match = input.match(EMBEDDED);
    if (match) return { ok: true, address: match[1] };
  }
  return {
    ok: false,
    error: "That does not look like a Solana address. Paste the pool address or the token mint (32 to 44 characters, no spaces).",
  };
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-6)}` : address;
}
