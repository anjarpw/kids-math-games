import { CapsuleGeometry, Mesh } from "three";
import { block, frontLabel, group, paint, printed, sideLabel, wrapper } from "./core";
import { crateModels, type CrateKit3D, type Slot } from "./crate";

/*
 * Sausages: one sausage lying down, a pack of ten side by side under clear
 * film, and a box of ten packs in black, red and gold stripes with a big sausage on it.
 */

const RADIUS = 4.5;
const LENGTH = 24; // between the round ends
const GAP = 10; // from one sausage to the next in a pack

const SKIN = paint("#c4553a", { rough: 0.45 });

let shape: CapsuleGeometry | undefined;

/** A sausage lying along v, the middle of it on (0, 0, 0). */
function sausage() {
  if (!shape) {
    shape = new CapsuleGeometry(RADIUS, LENGTH, 6, 16);
    shape.rotateX(Math.PI / 2);
    shape.translate(0, RADIUS, 0);
  }
  return new Mesh(shape, SKIN);
}

/* The pack: a card tray, ten sausages side by side, clear film over them and a label on top. */
const EDGE = 6;
const U = 10 * GAP + 2 * EDGE;
const V = LENGTH + 2 * RADIUS + 10;
const FLOOR = 1.5;
const PUFF = 2 * RADIUS + FLOOR + 1.5;
const slots: Slot[] = Array.from({ length: 10 }, (_, n) => ({ u: EDGE + (n + 0.5) * GAP, v: V / 2 }));

function sausageIcon(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#c4553a";
  ctx.beginPath();
  ctx.ellipse(10, 10, 8.5, 3.6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f0a088";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(5, 11);
  ctx.quadraticCurveTo(10, 6, 14, 6.5);
  ctx.stroke();
}

const STICKER_U = 44;
const STICKER_V = 18;

function pack() {
  // Printed fresh each time: the first build may come before the page's fonts are loaded.
  const sticker = printed(
    STICKER_U,
    STICKER_V,
    (ctx) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, STICKER_U, STICKER_V);
      ctx.fillStyle = "#c0392b";
      ctx.fillRect(0, 0, STICKER_U, 5);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 4px 'Nunito Variable', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FRANKS", STICKER_U / 2, 2.7);
      ctx.save();
      ctx.translate(3, 6.5);
      ctx.scale(0.5, 0.5);
      sausageIcon(ctx);
      ctx.restore();
      ctx.fillStyle = "#c0392b";
      ctx.font = "13px Bangers, sans-serif";
      ctx.fillText("10", STICKER_U / 2 + 2, 12.2);
      ctx.fillStyle = "#1b2a4e";
      ctx.font = "800 3.6px 'Nunito Variable', sans-serif";
      ctx.fillText("sausages", STICKER_U - 9.5, 12.5);
    },
    "#ffffff",
  );
  const card = paint("#f2e2b8", { rough: 0.8 });
  const film = paint("#e9f6ff", { opacity: 0.35, rough: 0.15 });
  const plain = paint("#ffffff");
  return group(
    block(0, U, 0, V, 0, FLOOR, card),
    // The film and its label come off, to show the sausages.
    wrapper(
      group(
        block(2, U - 2, 2, V - 2, FLOOR, PUFF, film),
        block(12, 40, 6, 10, PUFF, PUFF + 0.1, paint("#ffffff", { opacity: 0.5 })),
        block(U - STICKER_U - 8, U - 8, V - STICKER_V - 4, V - 4, PUFF, PUFF + 0.3, [plain, plain, sticker, plain, plain, plain]),
      ),
    ),
  );
}

/** A big sausage across a face w by h, bending up a little, outlined in white to stand out on the stripes. */
function bigSausage(w: number, h: number) {
  return (ctx: CanvasRenderingContext2D) => {
    const thick = h * 0.34;
    const x0 = w * 0.08 + thick / 2;
    const x1 = w * 0.92 - thick / 2;
    const y = h * 0.56;
    const bend = h * 0.16;
    const curve = (inset: number, lift: number) => {
      ctx.beginPath();
      ctx.moveTo(x0 + inset, y - lift);
      ctx.quadraticCurveTo(w / 2, y - bend * 2 - lift, x1 - inset, y - lift);
    };
    ctx.lineCap = "round";
    // The twists of skin at each end.
    for (const [x, dir] of [[x0, -1], [x1, 1]] as const) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x + dir * thick * 0.62, y, thick * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8a3422";
      ctx.beginPath();
      ctx.arc(x + dir * thick * 0.62, y, thick * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    // White halo, dark outline, skin, and a shine along the top.
    for (const [colour, width] of [
      ["#ffffff", thick + h * 0.08],
      ["#5a1e12", thick + h * 0.025],
      ["#c4553a", thick],
    ] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      curve(0, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = "#f0a088";
    ctx.lineWidth = thick * 0.16;
    curve(thick * 0.6, thick * 0.24);
    ctx.stroke();
    // Grill marks: short dark slants along it.
    ctx.strokeStyle = "rgba(70, 20, 10, 0.55)";
    ctx.lineWidth = thick * 0.1;
    for (let k = 1; k <= 5; k++) {
      const t = k / 6;
      const px = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * (w / 2) + t * t * x1;
      const py = (1 - t) * (1 - t) * y + 2 * t * (1 - t) * (y - bend * 2) + t * t * y;
      ctx.beginPath();
      ctx.moveTo(px - thick * 0.12, py + thick * 0.28);
      ctx.lineTo(px + thick * 0.12, py - thick * 0.28);
      ctx.stroke();
    }
  };
}

/** A round white badge saying "100 SAUSAGES", in the middle of a face w by h. */
function tenBadge(w: number, h: number) {
  return (ctx: CanvasRenderingContext2D) => {
    const r = h * 0.34;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1d1d22";
    ctx.lineWidth = r * 0.08;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#dd0000";
    ctx.font = `${r * 1.05}px Bangers, Impact, sans-serif`;
    ctx.fillText("100", w / 2, h / 2 - r * 0.12);
    ctx.fillStyle = "#1d1d22";
    ctx.font = `900 ${r * 0.26}px 'Nunito Variable', Arial, sans-serif`;
    ctx.fillText("SAUSAGES", w / 2, h / 2 + r * 0.55);
  };
}

/*
 * The box round the packs: striped black, red and gold from top to bottom,
 * a sausage and the brand on its black top, a big sausage on its long face and "100 sausages"
 * on its end. It is packaging: it comes off to show the packs.
 */
function sausageBox(u: number, v: number, z: number) {
  const [u0, u1, v0, v1, z0, z1] = [-3, u + 3, -3, v + 3, -3, z + 3];
  const W = u1 - u0;
  const D = v1 - v0;
  const H = z1 - z0;
  const third = H / 3;
  const black = paint("#1d1d22", { rough: 0.6 });
  const red = paint("#dd0000", { rough: 0.6 });
  const gold = paint("#ffce00", { rough: 0.6 });
  const brand = printed(
    W,
    D,
    (ctx) => {
      // Solid black first: a printed face is see-through wherever nothing is drawn.
      ctx.fillStyle = "#1d1d22";
      ctx.fillRect(0, 0, W, D);
      // The big sausage across the back of the lid, the brand under it.
      bigSausage(W, D * 0.62)(ctx);
      ctx.fillStyle = "#ffce00";
      ctx.font = `900 ${D * 0.24}px 'Nunito Variable', Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FRANKS", W / 2, D * 0.78);
    },
    "#1d1d22",
  );
  return wrapper(
    group(
      block(u0, u1, v0, v1, z0, z0 + third, gold),
      block(u0, u1, v0, v1, z0 + third, z1 - third, red),
      block(u0, u1, v0, v1, z1 - third, z1, [black, black, brand, black, black, black]),
      frontLabel(u0, v1, z0, W, H, bigSausage(W, H)),
      sideLabel(u1, v1, z0, D, H, tenBadge(D, H)),
    ),
  );
}

export const SAUSAGE_KIT: CrateKit3D = {
  thing: { build: sausage, cell: LENGTH + 2 * RADIUS + 2 },
  tray: { u: U, v: V, rim: FLOOR, slots, build: pack },
  stack: {
    cols: 2,
    layers: 5,
    layer: PUFF + 1,
    trayHeight: PUFF,
    build: sausageBox,
  },
};

export const sausageModels = crateModels(SAUSAGE_KIT);
