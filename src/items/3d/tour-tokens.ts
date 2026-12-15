import { BoxGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, type Material, type Object3D } from "three";
import { group, paint } from "./core";

/*
 * The tokens that tour the hundred board, to choose from: a pawn, a unicorn
 * and a white campervan, each about a tile across. Each is built facing right
 * on the screen (square to it, like the tiles), so turning it about the
 * upright faces it the way it goes. Its origin is the middle of its foot.
 * Each has a soft shade on the ground under it, so it stands on the board.
 */

export const TOKENS = ["van", "pawn", "unicorn"] as const;
export type TokenKind = (typeof TOKENS)[number];
export const TOKEN_NAMES: Record<TokenKind, string> = { pawn: "Pawn", unicorn: "Unicorn", van: "Campervan" };

function at<T extends Object3D>(object: T, x: number, y: number, z = 0): T {
  object.position.set(x, y, z);
  return object;
}

/** A box from corner to corner. */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, material: Material) {
  return at(new Mesh(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

const ball = (r: number, material: Material, x: number, y: number, z = 0) => at(new Mesh(new SphereGeometry(r, 24, 16), material), x, y, z);

let shadeMaterial: MeshBasicMaterial | null = null;

/** A soft shade on the ground, rx across and rz deep: dark in the middle, fading out. */
function shade(rx: number, rz: number) {
  if (!shadeMaterial) {
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
    if (canvas) {
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(20, 24, 40, 0.42)");
      g.addColorStop(0.55, "rgba(20, 24, 40, 0.2)");
      g.addColorStop(1, "rgba(20, 24, 40, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    shadeMaterial = new MeshBasicMaterial({ map: canvas ? new CanvasTexture(canvas) : null, color: canvas ? 0xffffff : 0x14182a, transparent: true, opacity: canvas ? 1 : 0.2, depthWrite: false });
  }
  const disc = new Mesh(new CircleGeometry(1, 48), shadeMaterial);
  disc.rotation.x = -Math.PI / 2;
  disc.scale.set(rx, rz, 1);
  // Just above the board, so the board does not hide it.
  disc.position.y = 0.4;
  return disc;
}

/** Square to the screen, facing right. */
function facingRight(...parts: Object3D[]) {
  const square = new Group();
  square.add(...parts);
  square.rotation.y = Math.PI / 4;
  return group(square);
}

function pawn() {
  const red = paint("#e5484d", { rough: 0.4 });
  const foot = at(new Mesh(new CylinderGeometry(19, 21, 7, 32), red), 0, 3.5);
  const body = at(new Mesh(new ConeGeometry(15, 42, 32), red), 0, 28);
  const head = ball(12, red, 0, 52);
  const shine = ball(3.5, paint("#ffffff", { rough: 0.2 }), -4, 57, 6);
  return group(shade(28, 28), foot, body, head, shine);
}

function unicorn() {
  const white = paint("#fbfaff", { rough: 0.5 });
  const pink = paint("#ff8fcf", { rough: 0.5 });
  const purple = paint("#a77bff", { rough: 0.5 });
  const gold = paint("#ffc93c", { rough: 0.3, metal: 0.3 });
  const dark = paint("#2e1a47", { rough: 0.3 });
  const parts: Object3D[] = [shade(34, 20)];
  // The body, lying along x.
  const body = at(new Mesh(new CapsuleGeometry(11, 20, 8, 24), white), -1, 30);
  body.rotation.z = Math.PI / 2;
  parts.push(body);
  // Legs, with golden hooves.
  for (const x of [-11, 9])
    for (const z of [-6, 6]) {
      parts.push(at(new Mesh(new CylinderGeometry(3.4, 3, 20, 12), white), x, 12, z));
      parts.push(at(new Mesh(new CylinderGeometry(3.8, 3.8, 3, 12), gold), x, 1.5, z));
    }
  // The neck, leaning forward, and the head on it.
  const neck = at(new Mesh(new CylinderGeometry(5.5, 7, 20, 16), white), 14, 42);
  neck.rotation.z = -0.55;
  parts.push(neck);
  const head = ball(8, white, 21, 52);
  head.scale.set(1.35, 0.95, 0.9);
  parts.push(head);
  // The horn.
  const horn = at(new Mesh(new ConeGeometry(2.4, 15, 16), gold), 22, 65);
  horn.rotation.z = -0.35;
  parts.push(horn);
  // Ears, eyes and a pink nose.
  for (const z of [-4, 4]) {
    const ear = at(new Mesh(new ConeGeometry(2, 6, 8), white), 17, 60, z);
    ear.rotation.z = 0.3;
    parts.push(ear, ball(1.6, dark, 25, 54, z * 1.55));
  }
  parts.push(ball(2.2, pink, 31.5, 50));
  // A rainbow mane down the neck, and a tail.
  [[15, 57, pink], [12, 52, purple], [9.5, 47, pink], [7.5, 42, purple]].forEach(([x, y, m]) => parts.push(ball(4.2, m as Material, x as number, y as number)));
  [[-15, 36, pink], [-19, 31, purple], [-21, 25, pink], [-21.5, 19, purple]].forEach(([x, y, m]) => parts.push(ball(4.4, m as Material, x as number, y as number)));
  return facingRight(...parts);
}

function van() {
  const white = paint("#ffffff", { rough: 0.45 });
  const grey = paint("#c9ced8", { rough: 0.5 });
  const glass = paint("#3a4a66", { rough: 0.15, metal: 0.2 });
  const tyre = paint("#2b2f36", { rough: 0.8 });
  const hub = paint("#e4e9ef", { rough: 0.3, metal: 0.4 });
  const stripe = paint("#6cc4e6", { rough: 0.45 });
  const lamp = paint("#fff3b0", { rough: 0.2 });
  const parts: Object3D[] = [
    shade(38, 24),
    // The body: low and long, the cab rounded down at the front.
    box(-28, 24, 6, 26, -14, 14, white),
    box(-28, 16, 26, 40, -14, 14, white),
    // The windscreen, sloping down to the bonnet.
    box(16, 24, 26, 37, -13, 13, white),
    box(-28, 28, 6, 10, -14.5, 14.5, grey), // a bumper all round
    box(23.5, 28, 10, 20, -14, 14, white), // the front
    // A pop-up roof.
    box(-20, 10, 40, 44, -12, 12, grey),
    // A stripe along each side, and the windows above it.
    box(-28, 24, 16, 19, -14.6, 14.6, stripe),
    box(-25, -4, 27, 36, -14.4, 14.4, glass),
    box(-1, 13, 27, 36, -14.4, 14.4, glass),
    box(17, 22, 27, 35, -13.5, 13.5, glass),
  ];
  // The windscreen glass: a slab leaning back over the cab's front.
  const screen = at(new Mesh(new BoxGeometry(1.5, 13, 24), glass), 21, 31);
  screen.rotation.z = 0.45;
  parts.push(screen);
  // Wheels, and headlamps.
  for (const x of [-17, 15])
    for (const z of [-14, 14]) {
      const wheel = at(new Mesh(new CylinderGeometry(7.5, 7.5, 5, 24), tyre), x, 7.5, z);
      wheel.rotation.x = Math.PI / 2;
      const cap = at(new Mesh(new CylinderGeometry(3.5, 3.5, 5.6, 16), hub), x, 7.5, z);
      cap.rotation.x = Math.PI / 2;
      parts.push(wheel, cap);
    }
  for (const z of [-9, 9]) parts.push(ball(3, lamp, 28, 16, z));
  return facingRight(...parts);
}

export function tokenModel(kind: string): Object3D {
  if (kind === "unicorn") return unicorn();
  if (kind === "van") return van();
  return pawn();
}
