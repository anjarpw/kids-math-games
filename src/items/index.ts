import { candy } from "./candy";
import { chocolate } from "./chocolate";
import { donut } from "./donut";
import { egg } from "./egg";
import { milk } from "./milk";
import { money } from "./money";
import { sausage } from "./sausage";
import { sushi } from "./sushi";
import type { ItemSet } from "./types";

export const ITEM_SETS: readonly ItemSet[] = [chocolate, egg, donut, milk, candy, sushi, sausage, money];
export const DEFAULT_ITEM_SET = chocolate;
export type { ItemSet } from "./types";

export function findItemSet(id: string | null | undefined): ItemSet {
  return ITEM_SETS.find((set) => set.id === id) ?? DEFAULT_ITEM_SET;
}

/**
 * The sets whose bigger pieces really weigh about as much as the ten smaller
 * ones they stand for, packaging and all: a balance can weigh them. Not money
 * (a bill weighs next to nothing) nor eggs (a crate is mostly air and card).
 */
export const WEIGHABLE_SETS: readonly ItemSet[] = ITEM_SETS.filter((set) => set.id !== "money" && set.id !== "egg");

/** The set that ?items=egg asks for, of `sets`, or null when the address names none (or a set that is not among them). */
export function pinnedItemSet(sets: readonly ItemSet[] = ITEM_SETS): ItemSet | null {
  if (typeof window === "undefined") return null;
  const id = new URLSearchParams(window.location.search).get("items");
  return sets.find((set) => set.id === id) ?? null;
}

/** Any of `sets` but `prev`, at random. Call from the browser only: it is random. */
export function randomItemSet(prev?: ItemSet, sets: readonly ItemSet[] = ITEM_SETS): ItemSet {
  const choices = sets.filter((set) => set !== prev);
  return choices[Math.floor(Math.random() * choices.length)];
}
