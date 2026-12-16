// Rules of the stocking game. No React here, so it is easy to test and reuse.

import type { Place } from "@/items/types";

export type Counts = Record<Place, number>;

export const VALUE: Counts = { hundreds: 100, tens: 10, ones: 1 };

// More than 9 ones or tens is allowed, so a child can see that
// ten of one kind should be swapped for one of the next.
export const MAX_ON_TRAY: Counts = { hundreds: 9, tens: 19, ones: 19 };

/** Biggest first, the way a number is written. */
export const WRITTEN_ORDER = ["hundreds", "tens", "ones"] as const;

export const emptyTray = (): Counts => ({ hundreds: 0, tens: 0, ones: 0 });

export const total = (tray: Counts): number =>
  tray.hundreds * VALUE.hundreds + tray.tens * VALUE.tens + tray.ones * VALUE.ones;

/** How many of each piece make `n` with as few pieces as possible. */
export const split = (n: number): Counts => ({
  hundreds: Math.floor(n / 100),
  tens: Math.floor(n / 10) % 10,
  ones: n % 10,
});

export function randomTarget(range: { min: number; max: number }, previous?: number): number {
  let next: number;
  do {
    next = range.min + Math.floor(Math.random() * (range.max - range.min + 1));
  } while (next === previous);
  return next;
}

/** What to call the pieces: one name and the plural for each place. */
export type Names = Record<Place, { one: string; many: string }>;

export const countLabel = (names: Names, place: Place, n: number): string =>
  `${n} ${n === 1 ? names[place].one : names[place].many}`;

export type Verdict = { solved: boolean; message: string };

export function check(target: number, tray: Counts, names: Names): Verdict {
  const want = split(target);

  if (total(tray) === target) {
    if (tray.ones > 9) {
      return { solved: false, message: `That is ${target}! Now swap 10 ${names.ones.many} for 1 ${names.tens.one}.` };
    }
    if (tray.tens > 9) {
      return { solved: false, message: `That is ${target}! Now swap 10 ${names.tens.many} for 1 ${names.hundreds.one}.` };
    }
    const parts = WRITTEN_ORDER.filter((p) => tray[p] > 0).map((p) => countLabel(names, p, tray[p]));
    const sentence = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
    return { solved: true, message: `Yes! ${target} is ${sentence}.` };
  }

  // What is on the tray, said back, and whether it is too little or too much.
  if (total(tray) === 0) return { solved: false, message: "You haven't added anything yet. Press + to add some!" };
  const parts = WRITTEN_ORDER.filter((p) => p in tray && (tray[p] > 0 || want[p] > 0)).map((p) => countLabel(names, p, tray[p]));
  const added = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return { solved: false, message: total(tray) < target ? `You added ${added}. I think you should add more!` : `You added ${added}. You added too many!` };
}

/** The headline of the stocking game's screens. */
export const STOCKING_TITLE = "Stock the Chocolate";
