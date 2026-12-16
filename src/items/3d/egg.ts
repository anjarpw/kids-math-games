import { ConeGeometry, CylinderGeometry, LatheGeometry, Mesh, Vector2 } from "three";
import { at, block, frontLabel, group, paint, wrapper } from "./core";
import { crateModels, gridSlotsAlongV, type CrateKit3D } from "./crate";

export const EGG_CELL = 27;
const EGG_HEIGHT = 26;
const EGG_R = 11;

/** An egg standing on its wide end: rounder below, more pointed above. */
function egg() {
  const points: Vector2[] = [];
  const waist = 11; // where it is widest
  for (let i = 0; i <= 14; i++) {
    const y = (EGG_HEIGHT * i) / 14;
    const t = y < waist ? (waist - y) / waist : (y - waist) / (EGG_HEIGHT - waist);
    points.push(new Vector2(EGG_R * Math.sqrt(Math.max(0, 1 - t * t)), y));
  }
  return new Mesh(new LatheGeometry(points, 18), paint("#fbf1df", { rough: 0.55 }));
}

/* The carton: grey paper pulp, a cup for each egg, and no lid. It lies along v: two eggs across, five along. */
const PULP = paint("#6b5e47", { rough: 1 });
const CARTON_RIM = 6;
const U = 2 * EGG_CELL;
const V = 5 * EGG_CELL;
const SLOTS = gridSlotsAlongV(EGG_CELL);

function carton() {
  const cups = SLOTS.map((s) => at(new Mesh(new CylinderGeometry(12, 10, 8, 16), PULP), s.u, s.v, CARTON_RIM + 4));
  // The pointed posts between the cups.
  const posts = [1, 2, 3, 4].map((k) => at(new Mesh(new ConeGeometry(4.5, 14, 16), PULP), EGG_CELL, k * EGG_CELL, CARTON_RIM + 7));
  return group(block(0, U, 0, V, 0, CARTON_RIM, PULP), ...cups, ...posts);
}

/* The crate: a hollow wooden box of slats, with gaps to see the eggs through. */
const WOOD = paint("#d6a364", { rough: 0.9 });
const SLAT = 16; // how tall a slat is
const SIDE = 4; // how far the crate stands out from the cartons
const T = 3; // how thick a slat is

function crate(u: number, v: number, z: number) {
  const heights = [0, 1, 2, 3].map((i) => (i * (z - SLAT)) / 3);
  const [u0, u1, v0, v1] = [-SIDE, u + SIDE, -SIDE, v + SIDE];
  const post = (pu: number, pv: number) => block(pu, pu + 5, pv, pv + 5, -5, z + 2, WOOD);
  // The back walls stay; the front walls come off on hover.
  const back = heights.flatMap((h) => [block(u0, u1, v0, v0 + T, h, h + SLAT, WOOD), block(u0, u0 + T, v0, v1, h, h + SLAT, WOOD)]);
  const front = heights.flatMap((h) => [block(u1 - T, u1, v0, v1, h, h + SLAT, WOOD), block(u0, u1, v1 - T, v1, h, h + SLAT, WOOD)]);
  const stamp = frontLabel(u0 + 8, v1, heights[3] + 2, u1 - u0 - 16, SLAT - 4, (ctx) => {
    ctx.fillStyle = "#6b4520";
    ctx.globalAlpha = 0.8;
    ctx.textAlign = "center";
    ctx.font = `${SLAT * 0.8}px Bangers, Impact, sans-serif`;
    ctx.fillText("FRESH EGGS", (u1 - u0 - 16) / 2, SLAT * 0.68);
  });
  return group(
    block(u0, u1, v0, v1, -5, 0, WOOD),
    post(u0 - 2, v0 - 2),
    ...back,
    wrapper(group(...front, stamp)),
    post(u0 - 2, v1 - 3),
    post(u1 - 3, v0 - 2),
    post(u1 - 3, v1 - 3),
  );
}

export const EGG_KIT: CrateKit3D = {
  thing: { build: egg, cell: EGG_CELL },
  tray: { u: U, v: V, rim: CARTON_RIM, slots: SLOTS, build: carton },
  // The two columns of cartons side by side across them (along u): the crate lies along v too.
  stack: { cols: 2, colsAlong: "u", layers: 5, layer: 34, trayHeight: CARTON_RIM + EGG_HEIGHT, build: crate },
};

export const eggModels = crateModels(EGG_KIT);
