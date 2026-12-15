"use client";

import dynamic from "next/dynamic";

// The game picks random numbers, so it is drawn only in the browser, never
// while the page is being built; otherwise the two numbers would differ.
const TourGame = dynamic(() => import("./tour-game").then((m) => m.TourGame), { ssr: false });

export function TourPlay() {
  return <TourGame />;
}
