/* Isometric layout helpers shared by the item sets: the surface pieces stand on, and where they go. u runs down to the right, v down to the left, z up. */
export const COS = 0.866;
export const SIN = 0.5;
/** Where a point lands on screen. */
export const pos = (u: number, v: number, z: number) => ({ x: (u - v) * COS, y: (u + v) * SIN - z });

/* The ground the pieces stand on: no slab, and only a sliver round the outside pieces, so the kinds stand close together. */
const FLOOR_EDGE = 0;
const FLOOR_MARGIN = 2;

/** How one kind of piece stands on the floor. */
export type Footing = {
  size: { width: number; height: number };
  /** Its art's top-left corner, from the point where its back corner meets the floor. */
  offset: { x: number; y: number };
  /** How much floor it covers: its length (u) and width (v). */
  foot: { u: number; v: number };
  /** How tall it stands, for the length of its shadow. */
  height: number;
};

/** Piles: so many pieces one on another before the next pile starts, each `lift` higher than the one under it. */
export type Pile = { count: number; lift: number };

/** The box some pieces take on screen: a rectangle in the same units as their positions. */
export type Extent = { x: number; y: number; width: number; height: number };

/**
 * A tidy grid on a flat surface. The first piece goes at the back; every next
 * one comes further forward. `across` pieces stand side by side, each next one
 * in front and to the left; the next row stands in front of that one, to the
 * right. An even gap keeps every piece apart. With `pile`, pieces go one on
 * another first, so many to a pile, and the piles stand in the grid. The area
 * fits nine pieces, the most a right answer needs; `extent` gives the box for
 * any number of them, in the positions' own units.
 */
export function floorGrid(across: number, piece: Footing, gap: number, pile: Pile = { count: 1, lift: 0 }) {
  const side = piece.foot.v + gap;
  const back = piece.foot.u + gap;
  const iso = (u: number, v: number, z = 0) => ({ x: (u - v) * COS, y: (u + v) * SIN - z });
  const spot = (n: number) => {
    const s = Math.floor(n / pile.count);
    return { u: Math.floor(s / across) * back, v: (s % across) * side, z: (n % pile.count) * pile.lift };
  };

  /** The box `count` pieces take, with the sliver of floor round them, before moving to the area's corner. */
  const box = (count: number) => {
    const n = Math.max(1, count);
    const piles = Math.ceil(n / pile.count);
    const rows = Math.ceil(piles / across);
    const cols = Math.min(piles, across);
    const [u0, u1, v0, v1] = [-FLOOR_MARGIN, (rows - 1) * back + piece.foot.u + FLOOR_MARGIN, -FLOOR_MARGIN, (cols - 1) * side + piece.foot.v + FLOOR_MARGIN];
    const corners = [iso(u0, v0), iso(u1, v0, -FLOOR_EDGE), iso(u1, v1, -FLOOR_EDGE), iso(u0, v1, -FLOOR_EDGE)];
    const tops = Array.from({ length: n }, (_, k) => {
      const o = spot(k);
      const at = iso(o.u, o.v, o.z);
      return { x: at.x + piece.offset.x, y: at.y + piece.offset.y };
    });
    const left = Math.min(...corners.map((c) => c.x), ...tops.map((t) => t.x));
    const top = Math.min(...corners.map((c) => c.y), ...tops.map((t) => t.y));
    const right = Math.max(...corners.map((c) => c.x), ...tops.map((t) => t.x + piece.size.width));
    const bottom = Math.max(...corners.map((c) => c.y), ...tops.map((t) => t.y + piece.size.height));
    return { left, top, right, bottom };
  };

  // Positions are from the corner of the area for nine.
  const nine = box(9);
  return {
    area: { width: nine.right - nine.left, height: nine.bottom - nine.top },
    extent: (count: number): Extent => {
      const b = box(count);
      return { x: b.left - nine.left, y: b.top - nine.top, width: b.right - b.left, height: b.bottom - b.top };
    },
    position: (n: number) => {
      const o = spot(n);
      const at = iso(o.u, o.v, o.z);
      return { x: at.x + piece.offset.x - nine.left, y: at.y + piece.offset.y - nine.top, lift: o.z };
    },
  };
}
