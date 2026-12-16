import type { Metadata, Viewport } from "next";
// Bundled with the app, so it also works offline.
import "@fontsource/bangers";
import "@fontsource-variable/nunito";
import "./globals.css";
import { THEME_SCRIPT } from "@/components/character-theme";

export const metadata: Metadata = {
  title: "Math Games",
  description: "Count, make, add and balance numbers with chocolate, eggs, donuts and more",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme is set on <html> before React runs, from the chosen character.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
