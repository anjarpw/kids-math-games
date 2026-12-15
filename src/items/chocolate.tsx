import { assemble } from "./assemble";
import type { ItemSet, PiecePosition } from "./types";

// Flat shapes with no outlines, as the design system asks. It has no browns,
// so the chocolate colours are our own.
const GROOVE = "#4a2412";
const TOP = "#91512b";
const LEFT = "#7b4122";
const RIGHT = "#5e2f16";
const ALMOND = "#dcc488"; // lot-sand

/* Isometric projection. u runs down to the right, v down to the left, z up. */
const COS = 0.866;
const SIN = 0.5;
const point = (u: number, v: number, z: number) => `${(u - v) * COS},${(u + v) * SIN - z}`;
/** Lays flat drawing (x = u, y = v) on a horizontal surface at height z. */
const onTop = (z: number) => `matrix(${COS} ${SIN} ${-COS} ${SIN} 0 ${-z})`;
/** A block u by v, from height z0 up to z1. */
function Block({ u, v, z0, z1, top, left, right }: { u: number; v: number; z0: number; z1: number; top: string; left: string; right: string }) {
  return (
    <>
      <polygon points={`${point(0, v, z1)} ${point(u, v, z1)} ${point(u, v, z0)} ${point(0, v, z0)}`} fill={left} />
      <polygon points={`${point(u, 0, z1)} ${point(u, v, z1)} ${point(u, v, z0)} ${point(u, 0, z0)}`} fill={right} />
      <polygon points={`${point(0, 0, z1)} ${point(u, 0, z1)} ${point(u, v, z1)} ${point(0, v, z1)}`} fill={top} />
    </>
  );
}

const CELL = 32;

// Almond bits set into every chunk: [x, y, tilt].
const ALMONDS: [number, number, number][] = [
  [11, 11, -30],
  [22, 15, 50],
  [13, 22, 20],
];

/** The moulded squares on top of a chunk or bar. */
function Squares({ across, down, z }: { across: number; down: number; z: number }) {
  return (
    <g transform={onTop(z)}>
      {Array.from({ length: across * down }, (_, i) => (
        <g key={i} transform={`translate(${(i % across) * CELL} ${Math.floor(i / across) * CELL})`}>
          <rect x="2.5" y="2.5" width="27" height="27" rx="4" fill={TOP} />
          {ALMONDS.map(([x, y, tilt]) => (
            <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="4.500" ry="2.900" transform={`rotate(${tilt} ${x} ${y})`} fill={ALMOND} />
          ))}
        </g>
      ))}
    </g>
  );
}

const CHUNK_HEIGHT = 13;

function ChunkShape() {
  return (
    <>
      <Block u={CELL} v={CELL} z0={0} z1={CHUNK_HEIGHT} top={GROOVE} left={LEFT} right={RIGHT} />
      <Squares across={1} down={1} z={CHUNK_HEIGHT} />
    </>
  );
}

const BAR_HEIGHT = 10;
const LAYER = 18; // a bar plus the open gap above it
const EDGE = "#b06a3c"; // light catching the top edge of a bar
const SHADE = "#1f0e05";

/** Ten-chunk bars (five by two), piled one on another. */
function BarStack({ count }: { count: number }) {
  const layer = LAYER;
  const height = BAR_HEIGHT;
  const u = 5 * CELL;
  const v = 2 * CELL;
  const topFace = (z: number) => `${point(0, 0, z)} ${point(u, 0, z)} ${point(u, v, z)} ${point(0, v, z)}`;
  const sides = (z0: number, z1: number) => [
    `${point(0, v, z1)} ${point(u, v, z1)} ${point(u, v, z0)} ${point(0, v, z0)}`,
    `${point(u, 0, z1)} ${point(u, v, z1)} ${point(u, v, z0)} ${point(u, 0, z0)}`,
  ];

  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const z0 = i * layer;
        const z1 = z0 + height;
        const covered = i < count - 1;
        // Bars lower in the pile get less light.
        const depth = Math.min(0.28, (count - 1 - i) * 0.035);
        return (
          <g key={i}>
            <Block u={u} v={v} z0={z0} z1={z1} top={covered ? TOP : GROOVE} left={LEFT} right={RIGHT} />
            {depth > 0 && sides(z0, z1).map((pts) => <polygon key={pts} points={pts} fill={SHADE} opacity={depth} />)}
            {/* The bar above casts a hard shadow into the gap. */}
            {covered && <polygon points={topFace(z1)} fill={SHADE} opacity="0.45" />}
            <polyline points={`${point(0, v, z1)} ${point(u, v, z1)} ${point(u, 0, z1)}`} fill="none" stroke={EDGE} strokeWidth="1.5" strokeLinejoin="round" />
          </g>
        );
      })}
      <Squares across={5} down={2} z={(count - 1) * layer + height} />
    </>
  );
}

/** The box around a shape drawn centred on the isometric origin. */
const isoBounds = (u: number, v: number, height: number) => ({
  x: -v * COS,
  y: -height,
  width: (u + v) * COS,
  height: (u + v) * SIN + height,
});

const CHUNK = isoBounds(CELL, CELL, CHUNK_HEIGHT);
/** The box around a bar, or a pile of bars, with room for the wrapper on top. */
function wrappedBounds(bars: number) {
  const b = isoBounds(5 * CELL, 2 * CELL, (bars - 1) * LAYER + BAR_HEIGHT);
  const pad = 6; // room for the wrapper and its peeled flap
  return { x: b.x - pad, y: b.y - 2 * pad - 14, width: b.width + 2 * pad, height: b.height + 3 * pad + 14 };
}
const BAR = wrappedBounds(1);
const BOX = wrappedBounds(10);

/* Each piece, moved so its box starts at (0, 0). */
const Chunk = () => (
  <g transform={`translate(${-CHUNK.x} ${-CHUNK.y})`}>
    <ChunkShape />
  </g>
);
/* The wrapper on a loose bar: silver foil torn open at the front, and a paper
   sleeve over the back. It has the class "wrapper", so it disappears on hover. */
const FOIL_TOP = "#e6e9f0";
const FOIL_LEFT = "#c3c9d6";
const FOIL_SHINE = "#f7f8fb";
const SLEEVE_TOP = "#e0334c"; // car-red
const SLEEVE_LEFT = "#c42640";
const SLEEVE_RIGHT = "#a51d35";
const SLEEVE_LINE = "#7e1428";
const BAND = "#ffd45c"; // horn
const BAND_SHADE = "#d99a14"; // horn-stripe

/**
 * A box from (u0, v0, z0) to (u1, v1, z1), showing its three visible faces.
 * Without `right`, its end at u1 is left open: for a thin wrapper, what it
 * wraps carries on out of that end.
 */
function Prism({ u0, u1, v0, v1, z0, z1, top, left, right }: { u0: number; u1: number; v0: number; v1: number; z0: number; z1: number; top: string; left: string; right?: string }) {
  return (
    <>
      <polygon points={`${point(u0, v1, z1)} ${point(u1, v1, z1)} ${point(u1, v1, z0)} ${point(u0, v1, z0)}`} fill={left} />
      {right && <polygon points={`${point(u1, v0, z1)} ${point(u1, v1, z1)} ${point(u1, v1, z0)} ${point(u1, v0, z0)}`} fill={right} />}
      <polygon points={`${point(u0, v0, z1)} ${point(u1, v0, z1)} ${point(u1, v1, z1)} ${point(u0, v1, z1)}`} fill={top} />
    </>
  );
}

function Wrapper() {
  // The foil hugs the chocolate; the sleeve hugs the foil. Both are thin, so
  // their cut ends are open: the chocolate carries on out of the foil, and the
  // foil carries on out of the sleeve.
  const foil = { u0: -1, v0: -1, v1: 2 * CELL + 1, z0: 0, z1: BAR_HEIGHT + 1 };
  const sleeve = { u0: -2, u1: 2 * CELL, v0: -2, v1: 2 * CELL + 2, z0: 0, z1: BAR_HEIGHT + 2 };
  const torn = 3 * CELL + 6; // the foil ends here, leaving the front chunks bare
  // The torn edge zigzags across the bar.
  const teeth = Array.from({ length: 9 }, (_, i) => {
    const v = foil.v0 + ((foil.v1 - foil.v0) * i) / 8;
    return { u: torn + (i % 2 === 0 ? 0 : 6), v };
  });
  const tornTop = teeth.map(({ u, v }) => point(u, v, foil.z1)).join(" ");
  const rim = (u: number, v0: number, v1: number, z0: number, z1: number) => `${point(u, v0, z1)} ${point(u, v1, z1)} ${point(u, v1, z0)}`;
  return (
    <g className="wrapper">
      <Prism u0={foil.u0} u1={torn} v0={foil.v0} v1={foil.v1} z0={foil.z0} z1={foil.z1} top={FOIL_TOP} left={FOIL_LEFT} />
      <polygon points={`${point(torn - 1, foil.v0, foil.z1)} ${tornTop} ${point(torn - 1, foil.v1, foil.z1)}`} fill={FOIL_TOP} />
      <polygon points={`${point(torn - 1, foil.v1, foil.z1)} ${point(torn + 6, foil.v1, foil.z1)} ${point(torn + 6, foil.v1, foil.z0)} ${point(torn - 1, foil.v1, foil.z0)}`} fill={FOIL_LEFT} />
      {/* The torn edge, with the chocolate showing just under it. */}
      <polyline points={tornTop} fill="none" stroke={GROOVE} strokeWidth="2" strokeLinejoin="round" />
      {/* A peeled corner of foil, lifting a little at the torn edge. */}
      <polygon points={`${point(torn, foil.v0 + 6, foil.z1)} ${point(torn + 12, foil.v0 + 12, foil.z1 + 5)} ${point(torn + 14, foil.v0 + 26, foil.z1 + 6)} ${point(torn + 6, foil.v0 + 32, foil.z1 + 2)} ${point(torn, foil.v0 + 28, foil.z1)}`} fill={FOIL_SHINE} />
      {/* The paper sleeve, wrapped round the foil over the back two rows, open at its end. */}
      <Prism u0={sleeve.u0} u1={sleeve.u1} v0={sleeve.v0} v1={sleeve.v1} z0={sleeve.z0} z1={sleeve.z1} top={SLEEVE_TOP} left={SLEEVE_LEFT} />
      <polyline points={rim(sleeve.u1, sleeve.v0, sleeve.v1, sleeve.z0, sleeve.z1)} fill="none" stroke={SLEEVE_RIGHT} strokeWidth="2" strokeLinejoin="round" />
      {/* A band round the sleeve. */}
      <polygon points={`${point(CELL - 6, sleeve.v0, sleeve.z1)} ${point(CELL + 6, sleeve.v0, sleeve.z1)} ${point(CELL + 6, sleeve.v1, sleeve.z1)} ${point(CELL - 6, sleeve.v1, sleeve.z1)}`} fill={BAND} />
      <polygon points={`${point(CELL - 6, sleeve.v1, sleeve.z1)} ${point(CELL + 6, sleeve.v1, sleeve.z1)} ${point(CELL + 6, sleeve.v1, sleeve.z0)} ${point(CELL - 6, sleeve.v1, sleeve.z0)}`} fill={BAND_SHADE} />
    </g>
  );
}

// Loose bars are drawn smaller than full scale, so a tray of them stays compact.
const BAR_SCALE = 0.7;
const BAR_SIZE = { width: BAR.width * BAR_SCALE, height: BAR.height * BAR_SCALE };
const Bar = () => (
  <g transform={`scale(${BAR_SCALE}) translate(${-BAR.x} ${-BAR.y})`}>
    <BarStack count={1} />
    <Wrapper />
  </g>
);
const BOX_SIZE = { width: BOX.width * BAR_SCALE, height: BOX.height * BAR_SCALE };
/** Red paper wrapped tightly round the bottom nine bars of a box, tied with a ribbon. */
function Package() {
  const u0 = -2;
  const u1 = 5 * CELL + 2;
  const v0 = -2;
  const v1 = 2 * CELL + 2;
  const z0 = -1;
  const z1 = 8 * LAYER + BAR_HEIGHT + 1;
  const mid = { u: (5 * CELL) / 2, v: CELL };
  const half = 7; // half the ribbon's width
  const face = (...corners: string[]) => corners.join(" ");
  return (
    <g className="wrapper">
      <Prism u0={u0} u1={u1} v0={v0} v1={v1} z0={z0} z1={z1} top={SLEEVE_TOP} left={SLEEVE_LEFT} right={SLEEVE_RIGHT} />
      {/* A line between each pair of bars, so the paper shows nine stacked inside. */}
      {Array.from({ length: 8 }, (_, i) => {
        const z = (i + 1) * LAYER - (LAYER - BAR_HEIGHT) / 2;
        return <polyline key={i} points={face(point(u0, v1, z), point(u1, v1, z), point(u1, v0, z))} fill="none" stroke={SLEEVE_LINE} strokeWidth="2" strokeLinejoin="round" />;
      })}
      {/* The ribbon goes round both ways, crossing on top. */}
      <polygon points={face(point(mid.u - half, v1, z1), point(mid.u + half, v1, z1), point(mid.u + half, v1, z0), point(mid.u - half, v1, z0))} fill={BAND} />
      <polygon points={face(point(u1, mid.v - half, z1), point(u1, mid.v + half, z1), point(u1, mid.v + half, z0), point(u1, mid.v - half, z0))} fill={BAND_SHADE} />
      <polygon points={face(point(mid.u - half, v0, z1), point(mid.u + half, v0, z1), point(mid.u + half, v1, z1), point(mid.u - half, v1, z1))} fill={BAND} />
      <polygon points={face(point(u0, mid.v - half, z1), point(u1, mid.v - half, z1), point(u1, mid.v + half, z1), point(u0, mid.v + half, z1))} fill={BAND} />
    </g>
  );
}

/** A box is ten bars piled up: nine wrapped in red paper, and a half-wrapped one on top. */
const Box = () => (
  <g transform={`scale(${BAR_SCALE}) translate(${-BOX.x} ${-BOX.y})`}>
    <BarStack count={9} />
    <Package />
    <g transform={`translate(0 ${-9 * LAYER})`}>
      <BarStack count={1} />
      <Wrapper />
    </g>
  </g>
);

/*
 * Where the ten smaller pieces sit inside a bar and a box, for the animation
 * that turns ten into one. Listed in the order they arrive, which is also
 * back to front.
 */

/** Ten chunks in a bar's five-by-two grid. */
const CHUNKS_IN_BAR: PiecePosition[] = Array.from({ length: 10 }, (_, i) => ({ u: (i % 5) * CELL, v: Math.floor(i / 5) * CELL }))
  .sort((a, b) => a.u - b.u || a.v - b.v) // from the top-left end of the bar
  .map(({ u, v }) => ({
    x: (CHUNK.x + (u - v) * COS - BAR.x) * BAR_SCALE,
    y: (CHUNK.y + (u + v) * SIN - BAR.y) * BAR_SCALE,
    scale: BAR_SCALE,
  }));

/** Ten bars in a box's stack, bottom first. Both are drawn at the same scale. */
const BARS_IN_BOX: PiecePosition[] = Array.from({ length: 10 }, (_, i) => ({
  x: (BAR.x - BOX.x) * BAR_SCALE,
  y: (BAR.y - i * LAYER - BOX.y) * BAR_SCALE,
  scale: 1,
}));

/* The tray's surface: a flat slab the pieces stand on. */
const FLOOR_TOP = "#dcc488"; // lot-sand
const FLOOR_LEFT = "#c4ab6e";
const FLOOR_RIGHT = "#a98f55";
const FLOOR_EDGE = 8; // how thick the slab looks
const FLOOR_MARGIN = 12; // floor showing round the outside pieces
const SHADOW = "#1b2a4e"; // ink

/** How one kind of piece stands on the floor. */
type Footing = {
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
function floorGrid(across: number, piece: Footing, gap: number) {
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
          {Array.from({ length: count }, (_, n) => n)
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

/**
 * A piece's hard shadow on a flat surface, in the box of its art: the ground it
 * covers (u by v), stretched towards the front right as if lit from the top left.
 * Most of it is hidden behind the piece, so the piece looks to stand on the surface.
 */
function groundShadow(bounds: { x: number; y: number }, scale: number, u: number, v: number, height: number) {
  const reach = Math.min(30, Math.max(4, height * scale * 0.35)) / scale;
  const at = (a: number, b: number) => `${((a - b) * COS - bounds.x) * scale},${((a + b) * SIN - bounds.y) * scale}`;
  return <polygon className="table-shadow" points={`${at(0, 0)} ${at(u + reach, 0)} ${at(u + reach, v)} ${at(0, v)}`} />;
}

const CHUNKS = floorGrid(5,{ size: CHUNK, offset: CHUNK, foot: { u: CELL, v: CELL }, height: CHUNK_HEIGHT }, 10);
const BAR_FOOT = { u: 5 * CELL * BAR_SCALE, v: 2 * CELL * BAR_SCALE };
const BARS = floorGrid(5, { size: BAR_SIZE, offset: { x: BAR.x * BAR_SCALE, y: BAR.y * BAR_SCALE }, foot: BAR_FOOT, height: BAR_HEIGHT * BAR_SCALE }, 8);
// Wider gaps for boxes, so tall stacks stand clear of each other.
const BOXES = floorGrid(3, { size: BOX_SIZE, offset: { x: BOX.x * BAR_SCALE, y: BOX.y * BAR_SCALE }, foot: BAR_FOOT, height: (9 * LAYER + BAR_HEIGHT) * BAR_SCALE }, 36);

export const chocolate: ItemSet = {
  title: "Chocolate Count",
  footnote: "*Do not lick the screen. It is not that kind of chocolate.",
  ones: {
    componentRef: Chunk,
    name: "chunk",
    plural: "chunks",
    description: "A chunk is the smallest piece.",
    positionFn: CHUNKS.position,
    size: CHUNK,
    shadow: groundShadow(CHUNK, 1, CELL, CELL, CHUNK_HEIGHT),
    area: CHUNKS.area,
    floor: CHUNKS.floor,
  },
  tens: {
    componentRef: Bar,
    name: "bar",
    plural: "bars",
    description: "A bar snaps into 10 chunks.",
    positionFn: BARS.position,
    size: BAR_SIZE,
    shadow: groundShadow(BAR, BAR_SCALE, 5 * CELL, 2 * CELL, BAR_HEIGHT),
    area: BARS.area,
    floor: BARS.floor,
    zoom: true,
    piecePositions: CHUNKS_IN_BAR,
    animateToPieces: assemble(CHUNKS_IN_BAR),
  },
  hundreds: {
    componentRef: Box,
    name: "box",
    plural: "boxes",
    description: "A box is 10 bars, stacked up.",
    positionFn: BOXES.position,
    size: BOX_SIZE,
    shadow: groundShadow(BOX, BAR_SCALE, 5 * CELL, 2 * CELL, 9 * LAYER + BAR_HEIGHT),
    area: BOXES.area,
    floor: BOXES.floor,
    zoom: true,
    piecePositions: BARS_IN_BOX,
    animateToPieces: assemble(BARS_IN_BOX),
  },
};
