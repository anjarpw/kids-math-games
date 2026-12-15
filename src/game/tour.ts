export const TOUR_TITLE = "The Number Tour";

/**
 * A tour: start on `a` of the hundred board and move till the moves add up
 * to `b`, or take `b` away. Adding, a + b is at most 100 and both are 1 to
 * 99; taking away, a is 2 to 100 and b is less than a.
 */
export type Sum = { a: number; b: number; op: "+" | "-" };

const between = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));

export function randomSum(previous?: Sum): Sum {
  for (;;) {
    const sum: Sum =
      Math.random() < 0.5
        ? (() => {
            const a = between(1, 99);
            return { a, b: between(1, 100 - a), op: "+" as const };
          })()
        : (() => {
            const a = between(2, 100);
            return { a, b: between(1, a - 1), op: "-" as const };
          })();
    if (!previous || sum.a !== previous.a || sum.b !== previous.b) return sum;
  }
}

/** Where the tour should end. */
export const answerOf = (s: Sum) => (s.op === "+" ? s.a + s.b : s.a - s.b);
/** What the moves must add up to: b, or b taken away. */
export const goalOf = (s: Sum) => (s.op === "+" ? s.b : -s.b);

export type Direction = "up" | "down" | "left" | "right";
/** What a move is worth: a step along a row is one, a row is ten. */
export const WORTH: Record<Direction, number> = { right: 1, left: -1, up: -10, down: 10 };

/**
 * The tile a move from `at` lands on, or null off the board. Along a row the
 * board counts on, as if through a portal: right from 20 is 21, at the start
 * of the next row; left from 31 is 30, at the end of the row above.
 */
export function step(at: number, direction: Direction): number | null {
  const to = at + WORTH[direction];
  return to >= 1 && to <= 100 ? to : null;
}

/** The direction from one tile to a tile next to it, if it is next to it. */
export function towards(from: number, to: number): Direction | null {
  for (const d of ["up", "down", "left", "right"] as const) if (step(from, d) === to) return d;
  return null;
}

/**
 * The trail after a move to `to`: back onto the trail, it shortens to there,
 * so the trail is always one path from the start to where the token is.
 */
export function walk(trail: number[], to: number): number[] {
  const back = trail.indexOf(to);
  return back >= 0 ? trail.slice(0, back + 1) : [...trail, to];
}

/** The worth of each move on the trail, in order. */
export const movesOf = (trail: number[]) => trail.slice(1).map((n, i) => n - trail[i]);

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
