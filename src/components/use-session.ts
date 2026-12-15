"use client";

import { useState } from "react";
import { pinnedItemSet, randomItemSet, type ItemSet } from "@/items";

/** Numbers in one game, before the cat's final cheer. */
export const TURNS = 10;
/** Points for a number got right on the first check; one less for each wrong check, never below 1. */
export const BEST_POINTS = 3;
export const MAX_SCORE = TURNS * BEST_POINTS;

/**
 * One game of TURNS numbers: which turn it is, the score so far, and the
 * things being counted, which change at random every turn unless `chosen`
 * or ?items= in the address fixes them. Random, so browser only.
 */
export function useSession(chosen?: ItemSet) {
  const [pinned] = useState(() => chosen ?? pinnedItemSet());
  const [items, setItems] = useState(() => pinned ?? randomItemSet());
  const [turn, setTurn] = useState(1);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [finished, setFinished] = useState(false);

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
      if (!pinned) setItems(randomItemSet(items));
    },
    restart() {
      setTurn(1);
      setScore(0);
      setMisses(0);
      setFinished(false);
      if (!pinned) setItems(randomItemSet(items));
    },
  };
}
