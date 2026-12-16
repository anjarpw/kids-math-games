import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three";

/*
 * The 3D models are measured in the same units as the old isometric drawings,
 * and seen from the same angle, so a model's picture lands where its drawing
 * did. u runs down to the right, v down to the left, z up. In three.js:
 * x is u, y is z (up), and z is v.
 */

export const COS = 0.866;
export const SIN = 0.5;

/** A rectangle on screen, in drawing units. */
export type Rect = { x: number; y: number; width: number; height: number };

/** Where a point in the model lands on screen, in drawing units. */
export const project = (p: Vector3) => ({ x: (p.x - p.z) * COS, y: (p.x + p.z) * SIN - p.y });

/** The screen rectangle round everything in a model, with a little room for soft edges. */
export function isoRect(model: Object3D, pad = 2): Rect {
  model.updateMatrixWorld(true);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const v = new Vector3();
  model.traverse((o) => {
    // What shows only on hover does not count: the piece keeps its size.
    if (!(o instanceof Mesh) || !o.visible || isInside(o)) return;
    const pos = (o.geometry as BufferGeometry).attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const p = project(v);
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
  });
  return { x: x0 - pad, y: y0 - pad, width: x1 - x0 + 2 * pad, height: y1 - y0 + 2 * pad };
}

/* Materials: matte by default, made once per colour. */
const made = new Map<string, MeshStandardMaterial>();
export function paint(color: string, opts: { rough?: number; metal?: number; opacity?: number } = {}): MeshStandardMaterial {
  const key = `${color}|${opts.rough ?? 0.75}|${opts.metal ?? 0}|${opts.opacity ?? 1}`;
  let m = made.get(key);
  if (!m) {
    const see = opts.opacity !== undefined && opts.opacity < 1;
    m = new MeshStandardMaterial({ color, roughness: opts.rough ?? 0.75, metalness: opts.metal ?? 0, transparent: see, opacity: opts.opacity ?? 1, depthWrite: !see });
    made.set(key, m);
  }
  return m;
}

/**
 * A picture painted with a 2D canvas, to print on a face: a label, a cow.
 * Only in the browser: anywhere else (measuring on the server) the face is plain.
 */
export function printed(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, base = "#ffffff"): MeshStandardMaterial {
  if (typeof document === "undefined") return paint(base);
  const canvas = document.createElement("canvas");
  const scale = 4;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  draw(ctx);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  // Printed faces glow a little, so a label stays readable on a face in shade.
  return new MeshStandardMaterial({ map, roughness: 0.8, transparent: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 });
}

/** A box from (u0, v0, z0) to (u1, v1, z1). Materials, if a list, go +u, -u, top, bottom, +v, -v. */
export function block(u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, material: Material | Material[]): Mesh {
  const mesh = new Mesh(new BoxGeometry(u1 - u0, z1 - z0, v1 - v0), material);
  mesh.position.set((u0 + u1) / 2, (z0 + z1) / 2, (v0 + v1) / 2);
  return mesh;
}

/** Puts an object at (u, v, z). */
export function at<T extends Object3D>(object: T, u: number, v: number, z: number): T {
  object.position.set(u, z, v);
  return object;
}

/** A group of objects. */
export function group(...objects: Object3D[]): Group {
  const g = new Group();
  for (const o of objects) g.add(o);
  return g;
}

/**
 * Marks packaging that comes off to show what is inside: it is drawn as its own
 * layer, which disappears on hover and in the large view.
 */
export function wrapper<T extends Object3D>(object: T): T {
  object.userData.wrapper = true;
  return object;
}

/**
 * Marks what shows only while the packaging is off (on hover): the opposite of
 * `wrapper`. For a piece whose insides would not fit inside it, such as a thin
 * $100 bill opening up into a tall pile of ten $10 bills.
 */
export function inside<T extends Object3D>(object: T): T {
  object.userData.inside = true;
  return object;
}

/** Whether an object is, or is in, what `inside` marks. */
export function isInside(object: Object3D): boolean {
  for (let o: Object3D | null = object; o; o = o.parent) if (o.userData.inside) return true;
  return false;
}

/** Whether an object is, or is inside, packaging marked by `wrapper`. */
export function isWrapper(object: Object3D): boolean {
  for (let o: Object3D | null = object; o; o = o.parent) if (o.userData.wrapper) return true;
  return false;
}

/** A flat label printed on the front-left face of a box (the face at v1, facing +v), from u0 along, z0 up. */
export function frontLabel(u0: number, v1: number, z0: number, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): Mesh {
  const mesh = new Mesh(new BoxGeometry(width, height, 0.2), printed(width, height, draw));
  mesh.position.set(u0 + width / 2, z0 + height / 2, v1 + 0.15);
  return mesh;
}

/** The same, on the front-right face (the face at u1, facing +u), from v1 back towards v0. */
export function sideLabel(u1: number, v1: number, z0: number, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): Mesh {
  const mesh = new Mesh(new BoxGeometry(width, height, 0.2), printed(width, height, draw));
  mesh.rotation.y = Math.PI / 2;
  mesh.position.set(u1 + 0.15, z0 + height / 2, v1 - width / 2);
  return mesh;
}

/** A rounded rectangle path, for drawing labels. */
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
