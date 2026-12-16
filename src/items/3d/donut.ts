import { CapsuleGeometry, Group, Mesh, SphereGeometry, TorusGeometry } from "three";
import { at, block, group, paint, printed } from "./core";
import { crateModels, gridSlotsAlongV, type CrateKit3D } from "./crate";

export const DONUT_CELL = 34;
const RING = 10; // from the middle of the hole to the middle of the dough
const TUBE = 5.5; // how thick the dough is

const SPRINKLE_COLOURS = ["#ffffff", "#ffd84a", "#7fd6ff"];

/** A donut lying flat, pink icing on top with sprinkles. */
function donut() {
  const dough = new Mesh(new TorusGeometry(RING, TUBE, 12, 32), paint("#dc9a50", { rough: 0.8 }));
  dough.rotation.x = -Math.PI / 2;
  dough.position.y = TUBE;
  // The icing: a flatter ring over the top half.
  const icing = new Mesh(new TorusGeometry(RING, TUBE + 0.6, 12, 32), paint("#ff8db7", { rough: 0.35 }));
  icing.rotation.x = -Math.PI / 2;
  icing.scale.set(1, 1, 0.55);
  icing.position.y = TUBE + 2;
  const sprinkles = Array.from({ length: 14 }, (_, i) => {
    const a = i * 2.4; // spread round the ring
    const r = RING + ((i % 3) - 1) * 2.6;
    const bit = new Mesh(new CapsuleGeometry(0.55, 2.4, 2, 6), paint(SPRINKLE_COLOURS[i % 3], { rough: 0.4 }));
    bit.rotation.set(Math.PI / 2, 0, a * 1.7);
    // Lying on the icing, whose top is a little under the dough's full height.
    return at(bit, Math.cos(a) * r, Math.sin(a) * r, TUBE * 2 - 0.4 - Math.abs((i % 3) - 1) * 0.5);
  });
  return group(dough, icing, ...sprinkles);
}

/* The pink box. It lies along v: two donuts across, five along. */
const U = 2 * DONUT_CELL;
const V = 5 * DONUT_CELL;
const FLOOR = 3;
const WALL = 12; // how tall its sides are: low, so the donuts show
const W = 2.5; // how thick its sides are
const LID = 3; // the shut lid, over the donuts' sprinkles
// The lid is propped open wide, leaning back, so the donuts inside show.
const OPEN = (70 * Math.PI) / 180;

const PINK = paint("#f985b0", { rough: 0.7 });
const INSIDE = paint("#ffd3e3", { rough: 0.9 });
const RIBBON = paint("#e0304d", { rough: 0.45 });
const SEAM = paint("#b8406c", { rough: 0.8 });

/** The lid's inside, with the shop's name. */
function lidInside() {
  return printed(U, V, (ctx) => {
    ctx.fillStyle = "#ffd3e3";
    ctx.fillRect(0, 0, U, V);
    ctx.fillStyle = "#e0608f";
    ctx.textAlign = "center";
    ctx.font = "24px Bangers, Impact, sans-serif";
    // Along the lid's length (v), which runs down the picture.
    ctx.translate(U / 2, V / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText("D O N U T S", 0, U * 0.1);
  });
}

function box(open: boolean) {
  if (!open) {
    // Shut: the lid on top, with a white band and a round sticker. Darker lines round it, where the lid
    // meets the box and along its bottom, so in a stack each box shows as one.
    const line = (z0: number, z1: number) => block(-0.3, U + 0.3, -0.3, V + 0.3, z0, z1, SEAM);
    return group(
      block(0, U, 0, V, 0, WALL + LID, PINK),
      line(0, 1),
      line(WALL - 0.4, WALL + 0.4),
      block(-0.2, U + 0.2, V / 2 - 6, V / 2 + 6, -0.2, WALL + LID + 0.2, paint("#fff4f8")),
      at(new Mesh(new TorusGeometry(7, 3.2, 8, 24), paint("#fff4f8")), U / 2, V * 0.22, WALL + LID).rotateX(-Math.PI / 2),
    );
  }
  // The lid turns on its back edge, along v at u = 0. Its inside faces down when shut, so turned up it faces the front.
  const lid = new Group();
  const panel = block(0, U, 0, V, -LID, 0, [PINK, PINK, PINK, lidInside(), PINK, PINK]);
  lid.add(panel);
  lid.position.set(0, WALL, 0);
  lid.rotation.z = OPEN;
  return group(
    block(0, U, 0, V, 0, FLOOR, PINK),
    block(W, U - W, W, V - W, FLOOR, FLOOR + 0.2, INSIDE),
    block(0, U, 0, W, 0, WALL, PINK),
    block(0, W, 0, V, 0, WALL, PINK),
    block(U - W, U, 0, V, 0, WALL, PINK),
    block(0, U, V - W, V, 0, WALL, PINK),
    lid,
  );
}

/** A ribbon round the whole stack, both ways, tied in a bow on top. */
function ribbon(u: number, v: number, z: number) {
  const h = 4;
  const loop = (side: number) => {
    const m = new Mesh(new TorusGeometry(7, 2, 10, 24), RIBBON);
    m.scale.set(1.3, 0.8, 1);
    m.rotation.set(0, Math.PI / 4, side * 0.5);
    return at(m, u / 2 + side * 7 * 0.7, v / 2 - side * 7 * 0.7, z + 6);
  };
  return group(
    block(u / 2 - h, u / 2 + h, -0.4, v + 0.4, -0.4, z + 0.4, RIBBON),
    block(-0.4, u + 0.4, v / 2 - h, v / 2 + h, -0.4, z + 0.4, RIBBON),
    loop(1),
    loop(-1),
    at(new Mesh(new SphereGeometry(4, 16, 12), RIBBON), u / 2, v / 2, z + 3),
  );
}

export const DONUT_KIT: CrateKit3D = {
  thing: { build: donut, cell: DONUT_CELL },
  tray: { u: U, v: V, rim: FLOOR, slots: gridSlotsAlongV(DONUT_CELL), build: box, hidesWhenShut: true },
  stack: { cols: 1, layers: 10, layer: WALL + LID, trayHeight: WALL + LID, build: ribbon },
};

export const donutModels = crateModels(DONUT_KIT);
