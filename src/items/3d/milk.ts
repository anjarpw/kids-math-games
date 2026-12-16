import { ExtrudeGeometry, Mesh, Shape, Vector2, type Material } from "three";
import { block, frontLabel, group, paint, printed, roundRect, wrapper } from "./core";
import { crateModels, gridSlotsAlongV, type CrateKit3D } from "./crate";

export const MILK_CELL = 24;
const A = 10; // half the width of a carton
const H = 44; // how tall its sides are
const PEAK = 6; // how much the gable rises

const CYAN = "#3cc6dd";
const WHITE = "#ffffff";

/** The cow on the front of a carton: a face 2A wide and H tall. */
function drawCow(ctx: CanvasRenderingContext2D) {
  const y = (n: number) => H + n; // from the old drawing, which counted up from the bottom
  ctx.fillStyle = CYAN;
  ctx.fillRect(0, 0, 2 * A, H);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillRect(0, 0, 2 * A, 7);
  ctx.fillRect(0, H - 6, 2 * A, 6);
  const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, rot = 0) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  };
  ellipse(A, y(-24), 7.5, 6.5, WHITE);
  ellipse(A - 7.5, y(-28), 2.6, 1.6, WHITE, -0.5);
  ellipse(A + 7.5, y(-28), 2.6, 1.6, WHITE, 0.5);
  ellipse(A - 3.5, y(-27), 2.6, 2.2, "#2a3140");
  ellipse(A + 5, y(-22), 1.6, 2, "#2a3140");
  ellipse(A, y(-20), 4.8, 3, "#ffb3c7");
  ellipse(A - 1.8, y(-20), 0.7, 0.7, "#c0607c");
  ellipse(A + 1.8, y(-20), 0.7, 0.7, "#c0607c");
  ellipse(A - 2.8, y(-24.5), 0.9, 0.9, "#2a3140");
  ellipse(A + 2.8, y(-24.5), 0.9, 0.9, "#2a3140");
}

let cowFace: Material | undefined;
let roof: ExtrudeGeometry | undefined;

/** A tetrapack standing on the ground, with a cow on its front. */
function carton() {
  cowFace ??= printed(2 * A, H, drawCow, CYAN);
  const side = paint(CYAN, { rough: 0.5 });
  if (!roof) {
    const triangle = new Shape([new Vector2(-A, 0), new Vector2(A, 0), new Vector2(0, PEAK)]);
    roof = new ExtrudeGeometry(triangle, { depth: 2 * A, bevelEnabled: false });
    roof.rotateY(Math.PI / 2);
    roof.translate(-A, H, 0);
  }
  return group(
    block(-A, A, -A, A, 0, H, [side, side, side, side, cowFace, side]),
    new Mesh(roof, side),
    block(-A, A, -1, 1, H + PEAK - 1, H + PEAK + 2.5, paint(WHITE, { rough: 0.5 })),
  );
}

/* The white tray. It lies along v: two cartons across, five along. */
const U = 2 * MILK_CELL;
const V = 5 * MILK_CELL;
const RIM = 8;

function tray() {
  return group(block(0, U, 0, V, 0, RIM, paint("#eef3f7")), block(3, U - 3, 3, V - 3, RIM, RIM + 0.2, paint("#cfe9f2")));
}

/**
 * Cow hide for the big box: white, with a few big black patches, some
 * running off the edge. Each face (by `face`) gets its own patches, the same
 * every time.
 */
function cowHide(w: number, h: number, face: number) {
  return (ctx: CanvasRenderingContext2D) => {
    let seed = 101 + face * 7919;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#1d1d22";
    // One patch for most squares of a grid, jiggled about inside its square.
    const cell = 80;
    for (let y = -cell / 2; y < h + cell / 2; y += cell) {
      for (let x = -cell / 2; x < w + cell / 2; x += cell) {
        if (next() < 0.45) continue;
        const cx = x + next() * cell;
        const cy = y + next() * cell;
        const r = 20 + next() * 14;
        // A lumpy round blob: points round it at uneven distances, joined by smooth curves.
        const n = 9;
        const pts = Array.from({ length: n }, (_, k) => {
          const a = (k / n) * Math.PI * 2 + next() * 0.4;
          const d = r * (0.6 + next() * 0.6);
          return { x: cx + Math.cos(a) * d * 1.15, y: cy + Math.sin(a) * d };
        });
        const mid = (k: number) => {
          const p = pts[k % n];
          const q = pts[(k + 1) % n];
          return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        };
        ctx.beginPath();
        const start = mid(0);
        ctx.moveTo(start.x, start.y);
        for (let k = 1; k <= n; k++) {
          const p = pts[k % n];
          const m = mid(k);
          ctx.quadraticCurveTo(p.x, p.y, m.x, m.y);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  };
}

function milkIcon(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#8fe6f2";
  ctx.beginPath();
  ctx.moveTo(5, 7);
  ctx.lineTo(10, 2);
  ctx.lineTo(15, 7);
  ctx.fill();
  ctx.fillStyle = "#35c4dc";
  ctx.fillRect(5, 7, 10, 13);
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.arc(10, 13, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a3140";
  ctx.beginPath();
  ctx.arc(9, 12.5, 1, 0, Math.PI * 2);
  ctx.fill();
}

/** The shop label on the big box's long face, w by h: "MOO MILK" on a stripe, a carton, and "100 cartons" in white on blue. */
function milkLabel(w: number, h: number) {
  return (ctx: CanvasRenderingContext2D) => {
    const stripe = h * 0.22;
    roundRect(ctx, 0, 0, w, h, 5);
    ctx.fillStyle = "#1fa3bd";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#1fa3bd";
    ctx.fillRect(0, 0, w, stripe);
    ctx.restore();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${stripe * 0.62}px 'Nunito Variable', Arial, sans-serif`;
    ctx.fillText("MOO MILK", w / 2, stripe * 0.72);
    const icon = h * 0.42;
    ctx.save();
    ctx.translate(w * 0.04, stripe + (h - stripe - icon) / 2);
    ctx.scale(icon / 20, icon / 20);
    milkIcon(ctx);
    ctx.restore();
    roundRect(ctx, w * 0.36, stripe + h * 0.04, w * 0.6, h * 0.96 - stripe - h * 0.04, 4);
    ctx.fillStyle = "#1fa3bd";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    // The number as big as the label lets it be: it is what counts.
    ctx.font = `${h * 0.58}px Bangers, Impact, sans-serif`;
    ctx.fillText("100", w * 0.66, h * 0.77);
    ctx.font = `900 ${h * 0.12}px 'Nunito Variable', Arial, sans-serif`;
    ctx.fillText("CARTONS", w * 0.66, h * 0.94);
  };
}

/*
 * The big box round the crates: cow hide all over, and the shop label in
 * the middle of its top.
 * It is packaging: it comes off on hover to show what it holds.
 */
function milkBox(u: number, v: number, z: number) {
  const [u0, u1, v0, v1, z0, z1] = [-3, u + 3, -3, v + 3, -3, z + 3];
  const W = u1 - u0;
  const D = v1 - v0;
  const H = z1 - z0;
  // The label: nearly as big as the top, a thin margin of hide round it.
  const w = Math.min(W * 0.92, (D * 0.92) / 0.7);
  const h = w * 0.7;
  // The top: hide, with the label printed on it (along u, its top edge at the back, so it reads from the front).
  const top = printed(W, D, (ctx) => {
    cowHide(W, D, 1)(ctx);
    ctx.save();
    ctx.translate((W - w) / 2, (D - h) / 2);
    milkLabel(w, h)(ctx);
    ctx.restore();
  });
  // The faces that show (+u, top, +v) printed; the hidden ones plain.
  const plain = paint("#ffffff");
  return wrapper(
    group(
      block(u0, u1, v0, v1, z0, z1, [printed(D, H, cowHide(D, H, 0)), plain, top, plain, printed(W, H, cowHide(W, H, 2)), plain]),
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

export const MILK_KIT: CrateKit3D = {
  thing: { build: carton, cell: MILK_CELL },
  tray: { u: U, v: V, rim: RIM, slots: gridSlotsAlongV(MILK_CELL), build: tray },
  stack: {
    cols: 2,
    // The two columns of trays side by side across them (along u): the box lies along v too.
    colsAlong: "u",
    layers: 5,
    layer: 60,
    trayHeight: RIM + H + PEAK + 2.5,
    build: milkBox,
  },
};

export const milkModels = crateModels(MILK_KIT);
