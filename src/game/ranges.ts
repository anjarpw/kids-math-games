import type { Place } from "@/items/types";

/** The number ranges a game can be played in. */
export const RANGES = [
  { id: "1-20", min: 1, max: 20, places: ["tens", "ones"] },
  { id: "1-99", min: 1, max: 99, places: ["tens", "ones"] },
  { id: "1-200", min: 1, max: 200, places: ["hundreds", "tens", "ones"] },
  { id: "1-999", min: 1, max: 999, places: ["hundreds", "tens", "ones"] },
] as const satisfies readonly { id: string; min: number; max: number; places: readonly Place[] }[];

export type Range = (typeof RANGES)[number];
export type RangeId = Range["id"];

export const findRange = (id: string): Range | undefined => RANGES.find((r) => r.id === id);

/** The biggest place a range needs: its pieces stand for the range on menus. */
export const biggestPlace = (range: Range): Place => range.places[0];
