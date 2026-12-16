import type { Object3D } from "three";
import { at, group } from "./core";

/*
 * Eggs, donuts, milk and candy are built the same way: a thing, a tray holding
 * ten of them, and ten trays piled into a stack. Each set brings the thing and
 * the packaging; this puts them together.
 */

export type Slot = { u: number; v: number; rot?: number };

/** Where a smaller piece sits inside a bigger one, in the bigger one's units: its origin at (u, v, z), turned `rot` degrees about the upright. */
export type Placement = { u: number; v: number; z: number; rot?: number };
/** Where the ten smaller pieces sit inside a ten and inside a hundred, in the order they are built. */
export type Parts = { tens: Placement[]; hundreds: Placement[] };

export type CrateKit3D = {
  thing: {
    /** Stands on (0, 0, 0), the middle of where it touches the ground, turned by `rot` degrees. */
    build: (rot?: number) => Object3D;
    /** The floor it takes up, a square. */
    cell: number;
  };
  tray: {
    /** Length (u) and width (v). The tray's back corner is at (0, 0, 0). */
    u: number;
    v: number;
    /** How high the things stand: the floor they stand on. */
    rim: number;
    slots: Slot[];
    /** The tray without its things: open for a lone tray, shut inside a stack. */
    build: (open: boolean) => Object3D;
    /** Shut, it hides its things: leave them out. */
    hidesWhenShut?: boolean;
    /**
     * It builds its things itself, in its own way (lying down, say), rather
     * than standing them on its slots. The slots still say where each one is.
     */
    holdsOwn?: boolean;
  };
  stack: {
    cols: number;
    /** Which way the columns stand side by side: along v (the usual), or along u. */
    colsAlong?: "u" | "v";
    layers: number;
    /** How much higher each layer is. */
    layer: number;
    /** How tall one full tray is, for the packaging round the stack. */
    trayHeight: number;
    /** Packaging round the whole stack, `u` by `v` and `z` tall, from (0, 0, 0). */
    build?: (u: number, v: number, z: number) => Object3D;
  };
};

/** Where the things sit on a tray (its slots, on its floor), and where the trays stand in a stack (column by column, each pile bottom up). */
export function crateParts(kit: CrateKit3D): Parts {
  const { tray, stack } = kit;
  const { du, dv } = stackFoot(kit);
  return {
    tens: tray.slots.map((s) => ({ u: s.u, v: s.v, z: tray.rim, rot: s.rot })),
    hundreds: Array.from({ length: stack.cols }, (_, c) => Array.from({ length: stack.layers }, (_, l) => ({ u: c * du, v: c * dv, z: l * stack.layer }))).flat(),
  };
}

/** The three models of a set: one thing, a tray of ten, and a stack of ten trays; and where the smaller ones sit in the bigger. */
export function crateModels(kit: CrateKit3D) {
  const { thing, tray, stack } = kit;
  const fullTray = (open: boolean) =>
    group(tray.build(open), ...(!tray.holdsOwn && (open || !tray.hidesWhenShut) ? tray.slots.map((s) => at(thing.build(s.rot), s.u, s.v, tray.rim)) : []));
  const topZ = (stack.layers - 1) * stack.layer + stack.trayHeight;
  return {
    ones: () => thing.build(),
    tens: () => fullTray(true),
    /** A ten shut: the tray with its lid on, for stacking (the balance's donut boxes). */
    shut: () => fullTray(false),
    hundreds: () => {
      const { u, v, du, dv } = stackFoot(kit);
      const trays = Array.from({ length: stack.cols }, (_, c) =>
        Array.from({ length: stack.layers }, (_, l) => at(fullTray(false), c * du, c * dv, l * stack.layer)),
      ).flat();
      return group(...trays, ...(stack.build ? [stack.build(u, v, topZ)] : []));
    },
    parts: crateParts(kit),
  };
}

/** A stack's floor, u by v, and how far each column of trays is from the one before (du along u, dv along v). */
export function stackFoot({ tray, stack }: CrateKit3D) {
  const alongU = stack.colsAlong === "u";
  return {
    u: alongU ? stack.cols * tray.u : tray.u,
    v: alongU ? tray.v : stack.cols * tray.v,
    du: alongU ? tray.u : 0,
    dv: alongU ? 0 : tray.v,
  };
}

/** Ten standing places, 2 across (u) and 5 along (v), one cell each. */
export const gridSlotsAlongV = (cell: number): Slot[] =>
  Array.from({ length: 10 }, (_, n) => ({ u: ((n % 2) + 0.5) * cell, v: (Math.floor(n / 2) + 0.5) * cell }));

/** Ten standing places in 5 by 2, one cell each. */
export const gridSlots = (cell: number): Slot[] =>
  Array.from({ length: 10 }, (_, n) => ({ u: (Math.floor(n / 2) + 0.5) * cell, v: ((n % 2) + 0.5) * cell }));
