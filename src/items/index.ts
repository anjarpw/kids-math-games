import { chocolate } from "./chocolate";
import type { ItemSet } from "./types";

/** Every kind of thing the game can count with. Add new item sets here. */
export const ITEM_SETS: readonly ItemSet[] = [chocolate];

export const DEFAULT_ITEM_SET = chocolate;

export type { ItemSet } from "./types";
