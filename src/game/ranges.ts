import type { Place } from "@/items/types";

/** The number ranges a game can be played in. */
export const RANGES = [
  { id: "1-20", min: 1, max: 20, places: ["tens", "ones"] },
  { id: "1-99", min: 1, max: 99, places: ["tens", "ones"] },
  { id: "1-200", min: 1, max: 200, places: ["hundreds", "tens", "ones"] },
  { id: "1-999", min: 1, max: 999, places: ["hundreds", "tens", "ones"] },
] as const satisfies readonly { id: string; min: number; max: number; places: readonly Place[] }[];

export type Range = (typeof RANGES)[number];

/** The balance's ranges: up to 99, tens and ones only. */
export const BALANCE_RANGES = RANGES.filter((r) => r.max <= 99);
export type RangeId = Range["id"];

export const findRange = (id: string): Range | undefined => RANGES.find((r) => r.id === id);

/** The biggest place a range needs: its pieces stand for the range on menus. */
export const biggestPlace = (range: Range): Place => range.places[0];

const DIGIT: Record<Place, (n: number) => number> = {
  ones: (n) => n % 10,
  tens: (n) => Math.floor(n / 10) % 10,
  hundreds: (n) => Math.floor(n / 100) % 10,
};

/** The most pieces of a place any number in the range needs: 2 tens up to 20, 9 ones. A level that never needs many can draw them bigger. */
export function mostOf(range: { min: number; max: number }, place: Place) {
  let most = 0;
  for (let n = range.min; n <= range.max && most < 9; n++) most = Math.max(most, DIGIT[place](n));
  return most;
}
