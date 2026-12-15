/* Isometric drawing helpers shared by the item sets. u runs down to the right, v down to the left, z up. */
export const COS = 0.866;
export const SIN = 0.5;
export const point = (u: number, v: number, z: number) => `${(u - v) * COS},${(u + v) * SIN - z}`;
/** The same point as numbers. */
export const pos = (u: number, v: number, z: number) => ({ x: (u - v) * COS, y: (u + v) * SIN - z });
/** Lays flat drawing (x = u, y = v) on a horizontal surface at height z. */
export const onTop = (z: number) => `matrix(${COS} ${SIN} ${-COS} ${SIN} 0 ${-z})`;

/** A block u by v, from height z0 up to z1. */
export function Block({ u, v, z0, z1, top, left, right }: { u: number; v: number; z0: number; z1: number; top: string; left: string; right: string }) {
  return (
    <>
      <polygon points={`${point(0, v, z1)} ${point(u, v, z1)} ${point(u, v, z0)} ${point(0, v, z0)}`} fill={left} />
      <polygon points={`${point(u, 0, z1)} ${point(u, v, z1)} ${point(u, v, z0)} ${point(u, 0, z0)}`} fill={right} />
      <polygon points={`${point(0, 0, z1)} ${point(u, 0, z1)} ${point(u, v, z1)} ${point(0, v, z1)}`} fill={top} />
    </>
  );
}

/**
 * A box from (u0, v0, z0) to (u1, v1, z1), showing its three visible faces.
 * Without `right`, its end at u1 is left open: for a thin wrapper, what it
 * wraps carries on out of that end.
 */
export function Prism({ u0, u1, v0, v1, z0, z1, top, left, right }: { u0: number; u1: number; v0: number; v1: number; z0: number; z1: number; top: string; left: string; right?: string }) {
  return (
    <>
      <polygon points={`${point(u0, v1, z1)} ${point(u1, v1, z1)} ${point(u1, v1, z0)} ${point(u0, v1, z0)}`} fill={left} />
      {right && <polygon points={`${point(u1, v0, z1)} ${point(u1, v1, z1)} ${point(u1, v1, z0)} ${point(u1, v0, z0)}`} fill={right} />}
      <polygon points={`${point(u0, v0, z1)} ${point(u1, v0, z1)} ${point(u1, v1, z1)} ${point(u0, v1, z1)}`} fill={top} />
    </>
  );
}

/** The box around a shape drawn centred on the isometric origin. */
export const isoBounds = (u: number, v: number, height: number) => ({
  x: -v * COS,
  y: -height,
  width: (u + v) * COS,
  height: (u + v) * SIN + height,
});

/* The tray's surface: a flat slab the pieces stand on. */
const FLOOR_TOP = "#dcc488"; // lot-sand
const FLOOR_LEFT = "#c4ab6e";
const FLOOR_RIGHT = "#a98f55";
const FLOOR_EDGE = 8; // how thick the slab looks
const FLOOR_MARGIN = 12; // floor showing round the outside pieces
const SHADOW = "#1b2a4e"; // ink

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
 * With `shadows` false, no shadow is drawn beside the pieces.
 */
export function floorGrid(across: number, piece: Footing, gap: number, shadows = true) {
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
    /** The surface, and a short hard shadow beside each piece standing on it. */
    floor: (count: number, hidden: readonly number[]) => {
      const [a0, a1, b0, b1] = surface(count);
      const reach = Math.min(30, Math.max(4, piece.height * 0.35)); // light from the top left
      return (
        <>
          <polygon points={`${pt(a0, b1)} ${pt(a1, b1)} ${pt(a1, b1, -FLOOR_EDGE)} ${pt(a0, b1, -FLOOR_EDGE)}`} fill={FLOOR_LEFT} />
          <polygon points={`${pt(a1, b0)} ${pt(a1, b1)} ${pt(a1, b1, -FLOOR_EDGE)} ${pt(a1, b0, -FLOOR_EDGE)}`} fill={FLOOR_RIGHT} />
          <polygon points={`${pt(a0, b0)} ${pt(a1, b0)} ${pt(a1, b1)} ${pt(a0, b1)}`} fill={FLOOR_TOP} />
          {shadows &&
            Array.from({ length: count }, (_, n) => n)
              .filter((n) => !hidden.includes(n))
              .map((n) => {
                const { u, v } = origin(n);
                // Shadows stay on the surface.
                const s0 = Math.min(u + reach, a1);
                const s1 = Math.min(u + piece.foot.u + reach, a1);
                return <polygon key={n} points={`${pt(s0, v)} ${pt(s1, v)} ${pt(s1, v + piece.foot.v)} ${pt(s0, v + piece.foot.v)}`} fill={SHADOW} opacity="0.18" />;
              })}
        </>
      );
    },
  };
}
