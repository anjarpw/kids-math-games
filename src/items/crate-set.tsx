import { assemble } from "./assemble";
import { stackFoot, type CrateKit3D } from "./3d/crate";
import { PieceImage } from "./3d/piece-image";
import { modelBox, modelRect } from "./3d/registry";
import { COS, SIN, floorGrid, pos } from "./iso";
import type { ItemSet, PiecePosition, Place } from "./types";

/*
 * A set built the same way for eggs, donuts, milk and candy: a thing, a tray
 * holding ten of them, and ten trays piled into a stack. The 3D models are in
 * src/items/3d; this lays their pictures out on the tray and in animations.
 */

export type CrateMeta = {
  id: string;
  subject: string;
  footnote?: string;
  names: Record<Place, { name: string; plural: string; description: string }>;
  /**
   * Packed close: the loose things nearly touching, as if about to merge, and
   * the trays piled three high. Left out, they stand apart in rows, as for
   * sushi and money.
   */
  packed?: boolean;
  /** Packed, the gap between loose things, if not the usual: below 0 when a thing is much smaller than its cell. */
  onesGap?: number;
};

/** Between loose things, and how many trays go in a pile: packed close, or spread out. */
const PACKED = { onesGap: 1, pile: 3, across: 3 };
const SPREAD = { onesGap: 10, pile: 1, across: 5 };

const S = 0.7; // trays and stacks are drawn smaller than the things
/** In the order the animation hands the pieces over: top-left first. */
const byScreen = (a: PiecePosition, b: PiecePosition) => Math.round(a.y / 8) - Math.round(b.y / 8) || a.x - b.x;

export function crateSet(meta: CrateMeta, kit: CrateKit3D): ItemSet {
  const { thing, tray, stack } = kit;
  const { u: U, v: V, rim: TH } = tray;
  const foot = stackFoot(kit);
  const id = (place: Place) => `${meta.id}/${place}`;

  // Where each picture lies, from its model's origin: the middle of a thing's
  // footprint, and the back corner of a tray or a stack.
  const R = modelRect(id("ones"));
  const T = modelRect(id("tens"));
  const K = modelRect(id("hundreds"));

  const One = () => <PieceImage id={id("ones")} scale={1} />;
  const Tens = () => <PieceImage id={id("tens")} scale={S} />;
  const Stack = () => <PieceImage id={id("hundreds")} scale={S} />;

  /* Where the smaller pieces sit inside the bigger one, for the animation. */
  const THINGS_IN_TRAY: PiecePosition[] = tray.slots
    .map((s) => {
      const p = pos(s.u, s.v, TH);
      return { x: (p.x + R.x - T.x) * S, y: (p.y + R.y - T.y) * S, scale: S, lift: TH * S };
    })
    .sort(byScreen);
  const cells = Array.from({ length: stack.cols }, (_, c) => Array.from({ length: stack.layers }, (_, l) => ({ c, l }))).flat();
  const TRAYS_IN_STACK: PiecePosition[] = cells
    .map(({ c, l }) => ({
      x: (T.x + c * (foot.du - foot.dv) * COS - K.x) * S,
      y: (T.y + c * (foot.du + foot.dv) * SIN - l * stack.layer - K.y) * S,
      scale: 1,
      lift: l * stack.layer * S,
    }))
    .sort(byScreen);

  const onesBox = { width: R.width, height: R.height };
  const trayBox = { width: T.width * S, height: T.height * S };
  const stackBox = { width: K.width * S, height: K.height * S };
  const cell = thing.cell;
  const pack = meta.packed ? { ...PACKED, onesGap: meta.onesGap ?? PACKED.onesGap } : SPREAD;
  // A tray in a pile stands on the tops of the things in the one under it.
  const trayTall = modelBox(id("tens")).max.y * S;
  const ONES = floorGrid(5, { size: onesBox, offset: { x: R.x, y: R.y + cell / 2 }, foot: { u: cell, v: cell }, height: -R.y }, pack.onesGap);
  const TRAYS = floorGrid(pack.across, { size: trayBox, offset: { x: T.x * S, y: T.y * S }, foot: { u: U * S, v: V * S }, height: stack.trayHeight * S }, 8, { count: pack.pile, lift: trayTall });
  const STACKS = floorGrid(3, { size: stackBox, offset: { x: K.x * S, y: K.y * S }, foot: { u: foot.u * S, v: foot.v * S }, height: -K.y * S }, 36);

  return {
    id: meta.id,
    subject: meta.subject,
    footnote: meta.footnote,
    ones: {
      componentRef: One,
      model: { id: id("ones"), scale: 1 },
      ...meta.names.ones,
      positionFn: ONES.position,
      size: onesBox,
      area: ONES.area,
      extent: ONES.extent,
    },
    tens: {
      componentRef: Tens,
      model: { id: id("tens"), scale: S },
      ...meta.names.tens,
      positionFn: TRAYS.position,
      size: trayBox,
      area: TRAYS.area,
      extent: TRAYS.extent,
      zoom: true,
      piecePositions: THINGS_IN_TRAY,
      animateToPieces: assemble(THINGS_IN_TRAY),
    },
    hundreds: {
      componentRef: Stack,
      model: { id: id("hundreds"), scale: S },
      ...meta.names.hundreds,
      positionFn: STACKS.position,
      size: stackBox,
      area: STACKS.area,
      extent: STACKS.extent,
      zoom: true,
      piecePositions: TRAYS_IN_STACK,
      animateToPieces: assemble(TRAYS_IN_STACK),
    },
  };
}
