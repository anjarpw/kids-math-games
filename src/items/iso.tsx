/* Isometric layout helpers shared by the item sets: the surface pieces stand on, and where they go. u runs down to the right, v down to the left, z up. */
export const COS = 0.866;
export const SIN = 0.5;
/** Where a point lands on screen. */
export const pos = (u: number, v: number, z: number) => ({ x: (u - v) * COS, y: (u + v) * SIN - z });

/* The tray's surface: a flat slab the pieces stand on. */
const FLOOR_EDGE = 8; // how thick the slab looks
const FLOOR_MARGIN = 12; // floor showing round the outside pieces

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

/**
 * A tidy grid on a flat surface. The first piece goes at the back; every next
 * one comes further forward. `across` pieces stand side by side, each next one
 * in front and to the left; the next row stands in front of that one, to the
 * right. An even gap keeps every piece apart. The area fits the surface for
 * nine pieces, the most a right answer needs; it grows if more come.
 */
export function floorGrid(across: number, piece: Footing, gap: number) {
  const side = piece.foot.v + gap;
  const back = piece.foot.u + gap;
  const iso = (u: number, v: number, z = 0) => ({ x: (u - v) * COS, y: (u + v) * SIN - z });
  const origin = (n: number) => ({ u: Math.floor(n / across) * back, v: (n % across) * side });

  /** The surface's corners for `count` pieces, as [u0, u1, v0, v1]. */
  const surface = (count: number) => {
    const n = Math.max(count, 9);
    const rows = Math.ceil(n / across);
    const cols = Math.min(n, across);
    return [-FLOOR_MARGIN, (rows - 1) * back + piece.foot.u + FLOOR_MARGIN, -FLOOR_MARGIN, (cols - 1) * side + piece.foot.v + FLOOR_MARGIN];
  };

  // The area holds the surface and nine pieces standing on it.
  const [u0, u1, v0, v1] = surface(9);
  const corners = [iso(u0, v0), iso(u1, v0, -FLOOR_EDGE), iso(u1, v1, -FLOOR_EDGE), iso(u0, v1, -FLOOR_EDGE)];
  const tops = Array.from({ length: 9 }, (_, n) => {
    const o = origin(n);
    const at = iso(o.u, o.v);
    return { x: at.x + piece.offset.x, y: at.y + piece.offset.y };
  });
  const left = Math.min(...corners.map((c) => c.x), ...tops.map((t) => t.x));
  const top = Math.min(...corners.map((c) => c.y), ...tops.map((t) => t.y));
  const right = Math.max(...corners.map((c) => c.x), ...tops.map((t) => t.x + piece.size.width));
  const bottom = Math.max(...corners.map((c) => c.y), ...tops.map((t) => t.y + piece.size.height));
  const pt = (u: number, v: number, z = 0) => {
    const { x, y } = iso(u, v, z);
    return `${x - left},${y - top}`;
  };

  return {
    area: { width: right - left, height: bottom - top },
    position: (n: number) => {
      const o = origin(n);
      const at = iso(o.u, o.v);
      return { x: at.x + piece.offset.x - left, y: at.y + piece.offset.y - top };
    },
    /**
     * The surface, as a placeholder: the live 3D drawing makes it a slab
     * under the pieces, seen by the same camera.
     */
    floor: (count: number) => {
      const [a0, a1, b0, b1] = surface(count);
      return <polygon data-floor={FLOOR_EDGE} points={`${pt(a0, b0)} ${pt(a1, b0)} ${pt(a1, b1)} ${pt(a0, b1)}`} fill="none" />;
    },
  };
}
