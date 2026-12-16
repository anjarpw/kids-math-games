// Rules of the balance game. No React here, so it is easy to test and reuse.

import { VALUE, WRITTEN_ORDER, type Counts, type Verdict } from "./stocking";

/** The left tray holds `left`; the right tray already holds `right`, less, which stays. */
export type Puzzle = { left: number; right: number };

/** A heavier left tray and a lighter right one, both in the range. Never the same pair twice running. */
export function randomPuzzle(range: { min: number; max: number }, previous?: Puzzle): Puzzle {
  let next: Puzzle;
  do {
    const left = Math.max(2, range.min) + Math.floor(Math.random() * (range.max - Math.max(2, range.min) + 1));
    const right = 1 + Math.floor(Math.random() * (left - 1));
    next = { left, right };
  } while (previous && next.left === previous.left && next.right === previous.right);
  return next;
}

/** How much the pieces added come to. */
export const added = (counts: Counts) => WRITTEN_ORDER.reduce((sum, p) => sum + counts[p] * VALUE[p], 0);

/** Does what was added make the trays balance? If not, which way it is out: too much on the right, or a few more to add. */
export function checkBalance(puzzle: Puzzle, counts: Counts): Verdict {
  const more = added(counts);
  const total = puzzle.right + more;
  if (total === puzzle.left) return { solved: true, message: `Balanced! ${puzzle.right} + ${more} = ${puzzle.left}.` };
  return {
    solved: false,
    message: total > puzzle.left ? "I think it's too many on the right side. Take some away!" : "I think there are a few more to be added.",
  };
}

export const BALANCE_TITLE = "Balance It";
