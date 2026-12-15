"use client";

import dynamic from "next/dynamic";
import type { RangeId } from "@/game/ranges";

// The game picks a random number, so it is drawn only in the browser, never
// while the page is being built; otherwise the two numbers would differ.
const BalanceGame = dynamic(() => import("./balance-game").then((m) => m.BalanceGame), { ssr: false });

export function BalancePlay({ rangeId }: { rangeId: RangeId }) {
  return <BalanceGame key={rangeId} rangeId={rangeId} />;
}
