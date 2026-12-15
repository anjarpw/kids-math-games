import { candy } from "./candy";
import { chocolate } from "./chocolate";
import { donut } from "./donut";
import { egg } from "./egg";
import { milk } from "./milk";
import { sausage } from "./sausage";
import { sushi } from "./sushi";
import type { ItemSet } from "./types";

export const ITEM_SETS: readonly ItemSet[] = [chocolate, egg, donut, milk, candy, sushi, sausage];
export const DEFAULT_ITEM_SET = chocolate;
export type { ItemSet } from "./types";

export function findItemSet(id: string | null | undefined): ItemSet {
  return ITEM_SETS.find((set) => set.id === id) ?? DEFAULT_ITEM_SET;
}

/** The set that ?items=egg asks for, or null when the address names none (or a set that does not exist). */
export function pinnedItemSet(): ItemSet | null {
  if (typeof window === "undefined") return null;
  const id = new URLSearchParams(window.location.search).get("items");
  return ITEM_SETS.find((set) => set.id === id) ?? null;
}

/** Any set but `prev`, at random. Call from the browser only: it is random. */
export function randomItemSet(prev?: ItemSet): ItemSet {
  const choices = ITEM_SETS.filter((set) => set !== prev);
  return choices[Math.floor(Math.random() * choices.length)];
}
