import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { at, block, group, paint, wrapper } from "./core";
import type { Parts } from "./crate";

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

/** A bar of two by five squares, lying along v, at height z. */
function bareBar(z = 0) {
  const squares = Array.from({ length: 10 }, (_, i) => square(Math.floor(i / 5) * CHOC_CELL, (i % 5) * CHOC_CELL, z + BAR_HEIGHT - 4));
  return group(block(0, 2 * CHOC_CELL, 0, 5 * CHOC_CELL, z, z + BAR_HEIGHT - 4, CHOC), ...squares);
}

/** A thin flap of foil peeled up from the torn edge, which runs across the bar (along u). */
function peel(u: number, v: number, z: number) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 6, 5, 12, 20, 6, 14, 26, 2, 6, 22, 0, 0].map((n, i) => n + [u, z, v][i % 3]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
  g.computeVertexNormals();
  return new Mesh(g, PEEL);
}

/**
 * The wrapper on a loose bar: silver foil torn open at the front, and a red
 * paper sleeve with a yellow band over the back. It comes off on hover.
 */
function barWrapper(z = 0) {
  const torn = 3 * CHOC_CELL + 6; // along the bar, the foil ends here, leaving the front chunks bare
  const u1 = 2 * CHOC_CELL; // across the bar
  return wrapper(
    group(
      block(-1, u1 + 1, -1, torn, z, z + BAR_HEIGHT + 1, FOIL),
      peel(5, torn, z + BAR_HEIGHT + 1),
      block(-2, u1 + 2, -2, 2 * CHOC_CELL, z, z + BAR_HEIGHT + 2, SLEEVE),
      block(-2.3, u1 + 2.3, CHOC_CELL - 6, CHOC_CELL + 6, z - 0.3, z + BAR_HEIGHT + 2.3, BAND),
    ),
  );
}

/** A bar, half unwrapped, lying along v: two squares across, five along. Its back corner is at (0, 0, 0). */
export function bar() {
  return group(bareBar(), barWrapper());
}

/** Red paper wrapped tightly round all ten bars of a box, tied with a ribbon both ways. */
function boxPaper() {
  const [u0, u1, v0, v1, z0] = [-2, 2 * CHOC_CELL + 2, -2, 5 * CHOC_CELL + 2, -1];
  // Over the top bar's almond bits too, which stand a little above it.
  const z1 = 9 * LAYER + BAR_HEIGHT + 3;
  // The middle across the bars, and along them.
  const mu = CHOC_CELL;
  const mv = (5 * CHOC_CELL) / 2;
  const half = 7;
  // A line between each pair of bars, so the paper shows ten stacked inside.
  const lines = Array.from({ length: 9 }, (_, i) => {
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

/** A box: ten bars piled up, all wrapped together in red paper. */
export function box() {
  const bars = Array.from({ length: 10 }, (_, i) => bareBar(i * LAYER));
  return group(...bars, boxPaper());
}

/** A bar's chunks, two across and five along; a box's bars, one on another. */
const CHOCOLATE_PARTS: Parts = {
  tens: Array.from({ length: 10 }, (_, i) => ({ u: Math.floor(i / 5) * CHOC_CELL, v: (i % 5) * CHOC_CELL, z: 0 })),
  hundreds: Array.from({ length: 10 }, (_, i) => ({ u: 0, v: 0, z: i * LAYER })),
};

export const chocolateModels = { ones: chunk, tens: bar, hundreds: box, parts: CHOCOLATE_PARTS };
