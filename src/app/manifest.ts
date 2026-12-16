import type { MetadataRoute } from "next";

// Written once, at build time: the app is a static export.
export const dynamic = "force-static";

/** The web app manifest: what the app is called and looks like when installed. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Math Games",
    short_name: "Math",
    description: "Count, make, add, balance and multiply with chocolate, eggs, snowmen and more",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // Either way round: the games lay themselves out for a tablet held either way.
    orientation: "any",
    background_color: "#ccdce8",
    theme_color: "#2a55c9",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
