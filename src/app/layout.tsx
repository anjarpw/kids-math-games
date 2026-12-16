import type { Metadata, Viewport } from "next";
// Bundled with the app, so it also works offline.
import "@fontsource/bangers";
import "@fontsource-variable/nunito";
import "./globals.css";
import { THEME_SCRIPT } from "@/components/character-theme";
import { SCALE_SCRIPT } from "@/components/screen-scale";
import { ServiceWorker } from "@/components/service-worker";

export const metadata: Metadata = {
  title: "Math Games",
  description: "Count, make, add, balance and multiply with chocolate, eggs, snowmen and more",
  // Installed on a home screen, it opens full screen, like an app.
  appleWebApp: { capable: true, title: "Math Games", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2a55c9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme is set on <html> before React runs, from the chosen character.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SCALE_SCRIPT }} />
      </head>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
