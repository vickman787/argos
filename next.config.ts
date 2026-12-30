import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@meteora-ag/dynamic-bonding-curve-sdk", "@coral-xyz/anchor"],
};

export default nextConfig;
