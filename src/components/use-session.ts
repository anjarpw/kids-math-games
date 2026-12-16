"use client";

import { useEffect, useState } from "react";
import { ITEM_SETS, pinnedItemSet, randomItemSet, type ItemSet } from "@/items";

/** Numbers in one game, before the cat's final cheer. */
export const TURNS = 10;
/** Points for a number got right on the first check; one less for each wrong check, never below 1. */
export const BEST_POINTS = 3;
export const MAX_SCORE = TURNS * BEST_POINTS;

/**
 * One game of TURNS numbers: which turn it is, the score so far, and the
 * things being counted, which change at random every turn unless `chosen`
 * or ?items= in the address fixes them; only ever from `sets`. Random, so
 * browser only.
 */
export function useSession(chosen?: ItemSet, sets: readonly ItemSet[] = ITEM_SETS) {
  const [pinned] = useState(() => chosen ?? pinnedItemSet(sets));
  const [items, setItems] = useState(() => pinned ?? randomItemSet(undefined, sets));
  const [turn, setTurn] = useState(1);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [finished, setFinished] = useState(false);

  // A secret: Ctrl+I swaps to the next set of things, there and then.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!e.ctrlKey || e.altKey || e.metaKey || e.key.toLowerCase() !== "i") return;
      e.preventDefault();
      setItems((now) => sets[(sets.indexOf(now) + 1) % sets.length]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sets]);

  return {
    items,
    turn,
    score,
    finished,
    lastTurn: turn === TURNS,
    /** A check that was wrong: this number is now worth a point less. */
    miss: () => setMisses((m) => m + 1),
    /** The number is right: adds its points, and says how many. */
    solve() {
      const points = Math.max(1, BEST_POINTS - misses);
      setScore((s) => s + points);
      return points;
    },
    /** On to the next number, or, after the last one, the end of the game. */
    advance() {
      if (turn >= TURNS) return setFinished(true);
      setTurn(turn + 1);
      setMisses(0);
      if (!pinned) setItems(randomItemSet(items, sets));
    },
    restart() {
      setTurn(1);
      setScore(0);
      setMisses(0);
      setFinished(false);
      if (!pinned) setItems(randomItemSet(items, sets));
    },
  };
}
