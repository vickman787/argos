import a from "@/data/baseline-a.json";
import b from "@/data/baseline-b.json";
import type { Baseline } from "./types";

/**
 * The sampled baseline, stored as two shards (baseline-a/b.json) so each file
 * stays small enough for connector-based deploys. Merged here, unchanged.
 */
export const baseline = {
  ...a,
  samples: [...a.samples, ...b.samples],
} as unknown as Baseline & { example: NonNullable<Baseline["example"]> };
