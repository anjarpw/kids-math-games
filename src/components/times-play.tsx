"use client";

import dynamic from "next/dynamic";

// The game picks random numbers, so it is drawn only in the browser, never
// while the page is being built; otherwise the two numbers would differ.
const TimesGame = dynamic(() => import("./times-game").then((m) => m.TimesGame), { ssr: false });

export function TimesPlay() {
  return <TimesGame />;
}
