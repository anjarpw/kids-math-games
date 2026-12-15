import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: `npm run build` writes plain HTML/CSS/JS to `out/`,
  // which Capacitor can bundle into an Android or iOS app without a server.
  output: "export",
  // Each page is a folder with index.html, which works best inside an Android or iOS app.
  trailingSlash: true,
  // The default image optimizer needs a server.
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
