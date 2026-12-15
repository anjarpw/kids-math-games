import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { at, block, group, paint, wrapper } from "./core";

export const CHOC_CELL = 32;
export const CHUNK_HEIGHT = 13;
export const BAR_HEIGHT = 10;
export const LAYER = 18; // a bar plus the gap above it

const CHOC = paint("#6e3a1f", { rough: 0.45 });
const SQUARE = paint("#80462a", { rough: 0.35 });
const ALMOND = paint("#e2c48c", { rough: 0.6 });
const FOIL = paint("#dfe3ea", { rough: 0.25, metal: 0.35 });
const SLEEVE = paint("#e0334c", { rough: 0.7 });
const BAND = paint("#ffd45c", { rough: 0.5 });
const SLEEVE_LINE = paint("#8f182c", { rough: 0.8 });
const PEEL = FOIL.clone();
PEEL.side = DoubleSide;

// Almond bits set into every square: [u, v, tilt in degrees].
const ALMONDS: [number, number, number][] = [
  [11, 11, -30],
  [22, 15, 50],
  [13, 22, 20],
];

let squareGeometry: RoundedBoxGeometry | undefined;

/** One moulded square on top of a chunk or bar, with almond bits, from (u, v) at height z. */
function square(u: number, v: number, z: number) {
  squareGeometry ??= new RoundedBoxGeometry(27, 6, 27, 2, 2);
  const top = at(new Mesh(squareGeometry, SQUARE), u + 16, v + 16, z + 1);
  const almonds = ALMONDS.map(([au, av, tilt]) => {
    const m = new Mesh(new SphereGeometry(1, 8, 6), ALMOND);
    m.scale.set(4.5, 1.6, 2.9);
    m.rotation.y = (-tilt * Math.PI) / 180;
    return at(m, u + au, v + av, z + 4);
  });
  return group(top, ...almonds);
}

/** A chunk: one square of chocolate. Its back corner is at (0, 0, 0). */
export function chunk() {
  return group(block(0, CHOC_CELL, 0, CHOC_CELL, 0, CHUNK_HEIGHT - 4, CHOC), square(0, 0, CHUNK_HEIGHT - 4));
}

/** A bar of five by two squares, lying at height z. */
function bareBar(z = 0) {
  const squares = Array.from({ length: 10 }, (_, i) => square((i % 5) * CHOC_CELL, Math.floor(i / 5) * CHOC_CELL, z + BAR_HEIGHT - 4));
  return group(block(0, 5 * CHOC_CELL, 0, 2 * CHOC_CELL, z, z + BAR_HEIGHT - 4, CHOC), ...squares);
}

/** A thin flap of foil peeled up from the torn edge. */
function peel(u: number, v: number, z: number) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 12, 5, 6, 14, 6, 20, 6, 2, 26, 0, 0, 22].map((n, i) => n + [u, z, v][i % 3]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
  g.computeVertexNormals();
  return new Mesh(g, PEEL);
}

/**
 * The wrapper on a loose bar: silver foil torn open at the front, and a red
 * paper sleeve with a yellow band over the back. It comes off on hover.
 */
function barWrapper(z = 0) {
  const torn = 3 * CHOC_CELL + 6; // the foil ends here, leaving the front chunks bare
  const v1 = 2 * CHOC_CELL;
  return wrapper(
    group(
      block(-1, torn, -1, v1 + 1, z, z + BAR_HEIGHT + 1, FOIL),
      peel(torn, 5, z + BAR_HEIGHT + 1),
      block(-2, 2 * CHOC_CELL, -2, v1 + 2, z, z + BAR_HEIGHT + 2, SLEEVE),
      block(CHOC_CELL - 6, CHOC_CELL + 6, -2.3, v1 + 2.3, z - 0.3, z + BAR_HEIGHT + 2.3, BAND),
    ),
  );
}

/** A bar, half unwrapped. Its back corner is at (0, 0, 0). */
export function bar() {
  return group(bareBar(), barWrapper());
}

/** Red paper wrapped tightly round the bottom nine bars of a box, tied with a ribbon both ways. */
function boxPaper() {
  const [u0, u1, v0, v1, z0] = [-2, 5 * CHOC_CELL + 2, -2, 2 * CHOC_CELL + 2, -1];
  const z1 = 8 * LAYER + BAR_HEIGHT + 1;
  const mu = (5 * CHOC_CELL) / 2;
  const mv = CHOC_CELL;
  const half = 7;
  // A line between each pair of bars, so the paper shows nine stacked inside.
  const lines = Array.from({ length: 8 }, (_, i) => {
    const z = (i + 1) * LAYER - (LAYER - BAR_HEIGHT) / 2;
    return block(u0 - 0.2, u1 + 0.2, v0 - 0.2, v1 + 0.2, z - 0.8, z + 0.8, SLEEVE_LINE);
  });
  return wrapper(
    group(
      block(u0, u1, v0, v1, z0, z1, SLEEVE),
      ...lines,
      block(mu - half, mu + half, v0 - 0.5, v1 + 0.5, z0 - 0.5, z1 + 0.5, BAND),
      block(u0 - 0.5, u1 + 0.5, mv - half, mv + half, z0 - 0.5, z1 + 0.5, BAND),
    ),
  );
}

/** A box: ten bars piled up, nine wrapped in red paper and a half-wrapped one on top. */
export function box() {
  const bars = Array.from({ length: 10 }, (_, i) => bareBar(i * LAYER));
  return group(...bars, boxPaper(), barWrapper(9 * LAYER));
}

export const chocolateModels = { ones: chunk, tens: bar, hundreds: box };
