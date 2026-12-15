"use client";

import dynamic from "next/dynamic";
import type { RangeId } from "@/game/ranges";

// The game picks a random number, so it is drawn only in the browser, never
// while the page is being built; otherwise the two numbers would differ.
const StockingGame = dynamic(() => import("./stocking-game").then((m) => m.StockingGame), { ssr: false });

export function StockingPlay({ rangeId }: { rangeId: RangeId }) {
  return <StockingGame key={rangeId} rangeId={rangeId} />;
}
