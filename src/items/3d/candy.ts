import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, Mesh, Shape, SphereGeometry, Vector2 } from "three";
import { at, block, group, paint } from "./core";
import { crateModels, type CrateKit3D, type Slot } from "./crate";
import { labelledBox } from "./packaging";

const U = 84;
const V = 50;
const FLOOR = 1.5; // the bag's bottom, under the candies
const PUFF = 10; // how tall the bag stands, candies and air
const END = 7; // the sealed strip at each end

/** The same ten places every time, spread out so no two candies touch. */
function scatter(): Slot[] {
  let seed = 7;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let gap = 17; gap > 8; gap -= 1) {
    const slots: Slot[] = [];
    for (let tries = 0; tries < 400 && slots.length < 10; tries += 1) {
      const u = 16 + next() * (U - 32);
      const v = 10 + next() * (V - 20);
      const rot = Math.round(next() * 180);
      if (slots.every((s) => Math.hypot(s.u - u, s.v - v) >= gap)) slots.push({ u, v, rot });
    }
    if (slots.length === 10) return slots;
  }
  throw new Error("no room for ten candies");
}

const BODY = paint("#ff7a3d", { rough: 0.3 });
const TWIST = paint("#ffd23f", { rough: 0.45 });

/** A wrapped sweet lying flat, turned by `rot` degrees: a round middle with a twist at each end. */
function candy(rot = 0) {
  const middle = new Mesh(new SphereGeometry(1, 20, 14), BODY);
  middle.scale.set(7, 3.4, 4.8);
  middle.position.y = 3.4;
  const stripe = new Mesh(new CylinderGeometry(1, 1, 2.6, 20), TWIST);
  stripe.rotation.x = Math.PI / 2;
  stripe.scale.set(3.6, 1, 5.0);
  stripe.position.y = 3.4;
  const twist = (side: number) => {
    const cone = new Mesh(new ConeGeometry(3.6, 6, 6), TWIST);
    cone.rotation.z = (side * Math.PI) / 2;
    return at(cone, side * 9, 0, 3.4);
  };
  const g = group(middle, stripe, twist(1), twist(-1));
  g.rotation.y = (rot * Math.PI) / 180;
  return g;
}

/** A sealed end of the bag, flat, with a jagged outer edge. */
function seal(outward: number) {
  const teeth = 6;
  const pts: Vector2[] = [new Vector2(0, 0)];
  for (let i = 0; i < teeth; i++) {
    pts.push(new Vector2(END, (i * V) / teeth), new Vector2(END + 2.5, ((i + 0.5) * V) / teeth));
  }
  pts.push(new Vector2(END, V), new Vector2(0, V));
  const geometry = new ExtrudeGeometry(new Shape(pts), { depth: 1.2, bevelEnabled: false });
  // Lie flat: the shape's y runs along v, its depth goes down.
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 1.2, 0);
  const mesh = new Mesh(geometry, paint("#8fdde9", { opacity: 0.85, rough: 0.3 }));
  if (outward < 0) {
    mesh.scale.x = -1;
    mesh.position.x = END;
  } else {
    mesh.position.x = U - END;
  }
  return mesh;
}

/** The sachet: a clear plastic bag the candies lie inside. */
function sachet() {
  const film = paint("#bdeefa", { opacity: 0.38, rough: 0.15 });
  return group(
    block(END, U - END, 0, V, 0, FLOOR, paint("#cdf1f8", { rough: 0.4 })),
    block(END, U - END, 0, V, FLOOR, PUFF, film),
    // Shine on the plastic.
    block(18, 44, 8, 13, PUFF, PUFF + 0.1, paint("#ffffff", { opacity: 0.55 })),
    block(50, 58, 8, 12, PUFF, PUFF + 0.1, paint("#ffffff", { opacity: 0.45 })),
    seal(-1),
    seal(1),
  );
}

function candyIcon(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath();
  ctx.moveTo(6, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(0, 15);
  ctx.moveTo(14, 10);
  ctx.lineTo(20, 5);
  ctx.lineTo(20, 15);
  ctx.fill();
  ctx.fillStyle = "#ff7a3d";
  ctx.beginPath();
  ctx.ellipse(10, 10, 6.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(8.6, 5, 2.8, 10);
}

export const CANDY_KIT: CrateKit3D = {
  thing: { build: candy, cell: 26 },
  tray: { u: U, v: V, rim: FLOOR, slots: scatter(), build: sachet },
  stack: {
    cols: 1,
    layers: 10,
    layer: PUFF + 1,
    trayHeight: PUFF,
    build: (u, v, z) => labelledBox(u, v, z, { brand: "SWEETIES", word: "sachets", colour: "#e8503a", icon: candyIcon }),
  },
};

export const candyModels = crateModels(CANDY_KIT);
