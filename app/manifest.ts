import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Argos — a hundred eyes on every Meteora launch",
    short_name: "Argos",
    description: "Forensic case files for Meteora DBC launches.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0e1a",
    theme_color: "#0b0e1a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
