import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, Mesh, Shape, SphereGeometry, Vector2 } from "three";
import { at, block, frontLabel, group, paint, printed, roundRect, wrapper } from "./core";
import type { Object3D } from "three";
import { crateModels, type CrateKit3D, type Slot } from "./crate";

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
  const mesh = new Mesh(geometry, paint("#ff8cc6", { opacity: 0.85, rough: 0.3 }));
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
  // Candy-pink film, as the big box, the seals a deeper shade of it.
  const film = paint("#ffb3d9", { opacity: 0.38, rough: 0.15 });
  return group(
    block(END, U - END, 0, V, 0, FLOOR, paint("#ffe0f0", { rough: 0.4 })),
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

const RAINBOW = ["#ff4d4d", "#ff9a3c", "#ffd93d", "#5cd65c", "#4da6ff", "#9b6bff"];

/** A rainbow logo: an arch of six bands, red outside, standing on a white cloud at each foot. Its arch is r wide either side of (cx, cy). */
function rainbowLogo(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const band = r * 0.12;
  ctx.lineWidth = band + 0.3; // a hair over, so no gaps between bands
  RAINBOW.forEach((colour, k) => {
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(cx, cy, r - band * (k + 0.5), Math.PI, Math.PI * 2);
    ctx.stroke();
  });
  ctx.fillStyle = "#ffffff";
  for (const side of [-1, 1]) {
    const fx = cx + side * (r - band * 3);
    for (const [dx, dy, cr] of [[-0.24, 0.04, 0.2], [0, -0.08, 0.26], [0.24, 0.04, 0.2]]) {
      ctx.beginPath();
      ctx.arc(fx + dx * r, cy + dy * r, cr * r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * The big box's outside, on a face w by h: candy pink, with rainbow logos
 * in staggered rows.
 */
function rainbowSkin(w: number, h: number) {
  return (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = "#ffd6ec";
    ctx.fillRect(0, 0, w, h);
    const step = 26;
    for (let row = 0, y = step * 0.6; y < h + step; row++, y += step * 0.8) {
      for (let x = (row % 2) * (step / 2); x < w + step; x += step) {
        rainbowLogo(ctx, x, y, 8);
      }
    }
  };
}

/** The shop label on the big box's long face, w by h: "SWEETIES" on a stripe, a candy, and "100 candies". */
function candyLabel(w: number, h: number) {
  return (ctx: CanvasRenderingContext2D) => {
    const stripe = h * 0.22;
    roundRect(ctx, 0, 0, w, h, 5);
    ctx.fillStyle = "#fffaf0";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#e8503a";
    ctx.fillRect(0, 0, w, stripe);
    ctx.restore();
    ctx.textAlign = "center";
    ctx.fillStyle = "#fffaf0";
    ctx.font = `900 ${stripe * 0.62}px 'Nunito Variable', Arial, sans-serif`;
    ctx.fillText("SWEETIES", w / 2, stripe * 0.72);
    const icon = h * 0.42;
    ctx.save();
    ctx.translate(w * 0.04, stripe + (h - stripe - icon) / 2);
    ctx.scale(icon / 20, icon / 20);
    candyIcon(ctx);
    ctx.restore();
    ctx.fillStyle = "#e8503a";
    // The number as big as the label lets it be: it is what counts.
    ctx.font = `${h * 0.58}px Bangers, Impact, sans-serif`;
    ctx.fillText("100", w * 0.66, h * 0.77);
    ctx.fillStyle = "#2e1a47";
    ctx.font = `900 ${h * 0.12}px 'Nunito Variable', Arial, sans-serif`;
    ctx.fillText("CANDIES", w * 0.66, h * 0.94);
  };
}

/** How much bigger the big box is than the stack inside it. */
const BOX_GROW = 1.3;

/*
 * The big box round the sachets: pink with rainbows all over, and the shop
 * label in the middle of its top.
 * It is packaging: it comes off on hover to show what it holds.
 */
function candyBox(u: number, v: number, z: number) {
  // 1.3 times as big each way as a box just round the stack, with room to spare round it: the stack stands in its middle, on its floor.
  const W = (u + 6) * BOX_GROW;
  const D = (v + 6) * BOX_GROW;
  const H = (z + 6) * BOX_GROW;
  const [u0, v0, z0] = [(u - W) / 2, (v - D) / 2, -3];
  const [u1, v1, z1] = [u0 + W, v0 + D, z0 + H];
  // The label: nearly as big as the top, a thin margin of rainbows round it.
  const w = Math.min(W * 0.92, (D * 0.92) / 0.7);
  const h = w * 0.7;
  // The top: rainbows, with the label printed on it (along u, its top edge at the back, so it reads from the front).
  const top = printed(W, D, (ctx) => {
    rainbowSkin(W, D)(ctx);
    ctx.save();
    ctx.translate((W - w) / 2, (D - h) / 2);
    candyLabel(w, h)(ctx);
    ctx.restore();
  });
  // The faces that show (+u, top, +v) printed; the hidden ones plain.
  const plain = paint("#ffffff");
  return wrapper(
    group(
      block(u0, u1, v0, v1, z0, z1, [printed(D, H, rainbowSkin(D, H)), plain, top, plain, printed(W, H, rainbowSkin(W, H)), plain]),
      // "This way up" arrows at the top left of the long face.
      frontLabel(u0 + 4, v1, z1 - 24, 22, 20, (ctx) => {
        ctx.strokeStyle = "#2e1a47";
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 2;
        for (const x of [6, 16]) {
          ctx.beginPath();
          ctx.moveTo(x, 18);
          ctx.lineTo(x, 4);
          ctx.moveTo(x - 4, 8);
          ctx.lineTo(x, 4);
          ctx.lineTo(x + 4, 8);
          ctx.stroke();
        }
      }),
    ),
  );
}

/*
 * The sachet is drawn above lying along u; it stands turned a quarter round
 * (about the upright line, +v towards +u), so it lies along v, and moved U
 * along v to have its back corner on (0, 0, 0) again. A point (u, v) of it
 * goes to (v, U - u). Its candies turn with it.
 */
const TURNED_SLOTS: Slot[] = scatter().map((s) => ({ u: s.v, v: U - s.u, rot: (s.rot ?? 0) + 90 }));
function turnedSachet(): Object3D {
  const bag = sachet();
  bag.rotation.y = Math.PI / 2;
  bag.position.z = U;
  return group(bag);
}

export const CANDY_KIT: CrateKit3D = {
  thing: { build: candy, cell: 26 },
  tray: { u: V, v: U, rim: FLOOR, slots: TURNED_SLOTS, build: turnedSachet },
  stack: {
    cols: 1,
    layers: 10,
    layer: PUFF + 1,
    trayHeight: PUFF,
    build: candyBox,
  },
};

export const candyModels = crateModels(CANDY_KIT);
