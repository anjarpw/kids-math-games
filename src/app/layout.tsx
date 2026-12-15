import type { Metadata, Viewport } from "next";
// Bundled with the app, so it also works offline.
import "@fontsource/bangers";
import "@fontsource-variable/nunito";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chocolate Count",
  description: "Make numbers with chocolate chunks, bars and boxes",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
