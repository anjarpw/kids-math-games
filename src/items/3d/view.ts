import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { COS, isInside, isWrapper, paint, project, type Rect } from "./core";
import { buildModel } from "./registry";

/*
 * Browser only. One shared WebGL renderer draws every piece. A group of
 * pieces (a tray column, the pile on the table, one piece on a button) is a
 * small 3D scene, seen by one camera with a long lens: a gentle perspective.
 * The camera aims at the middle of the group. Standing still, it looks from
 * the old isometric angle, so the pieces land where the layout put them; it
 * can swing round the group along an arc, a little, following the pointer.
 */

/** Screen units per model unit along the camera's own axes, as in the isometric drawing. */
const K = Math.SQRT2 * COS;
/** How far the camera stands from a group, in group sizes: near enough that the perspective shows, so nothing looks flat. */
const FOCAL = 3.5;
/**
 * For a nearly flat view ([data-flat]): the camera much further off, so
 * upright lines stay upright and a pile stands straight, not leaning out
 * from the middle of the screen as the perspective makes it.
 */
export const FLAT_FOCAL = 20;
/** The camera's height above the ground at rest, as an angle: halfway between looking across and looking down. */
export const ELEVATION = Math.PI / 4;
const UP = new Vector3(0, 1, 0);

/** Where the camera has swung to from the isometric angle: round the group (yaw, to the right) and up (pitch). */
export type Turn = { yaw: number; pitch: number };
export const STILL: Turn = { yaw: 0, pitch: 0 };
/**
 * What to draw of a piece's packaging: all of it, none of it (and what shows
 * only on hover), or only it (hidden behind what it holds). "base" is for still
 * pictures: no packaging, and nothing of what shows only on hover.
 */
export type WrapperMode = "show" | "hide" | "only" | "base";

/** A piece ready to draw: its meshes merged by material, in a holder that places it. */
type Ready = {
  holder: Group;
  /** `inside`: drawn only while the packaging is off. */
  parts: { mesh: Mesh; wrapper: boolean; inside: boolean; material: Material }[];
  hasWrapper: boolean;
  /** The space it takes, around its own origin. */
  bounds: Box3;
  /** Its outline: the corners of its footprint, at its bottom and at its top. Tighter than `bounds` for something turned. */
  outline: Vector3[];
};

/** The corners of the footprint (x, z) of everything in the meshes, at their lowest and highest. */
function outlineOf(meshes: Mesh[]): Vector3[] {
  const pts: [number, number][] = [];
  let low = Infinity;
  let high = -Infinity;
  for (const m of meshes) {
    const a = m.geometry.getAttribute("position");
    for (let i = 0; i < a.count; i++) {
      pts.push([a.getX(i), a.getZ(i)]);
      low = Math.min(low, a.getY(i));
      high = Math.max(high, a.getY(i));
    }
  }
  if (!pts.length) return [];
  // The convex hull of the footprint, by the monotone chain.
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const p of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  const hull = [...half(pts), ...half([...pts].reverse())];
  return hull.flatMap(([x, z]) => [new Vector3(x, low, z), new Vector3(x, high, z)]);
}

/** Splits a mesh's geometry into one geometry per material, in world space, unindexed, with the same attributes. */
function pieces(mesh: Mesh): { geometry: BufferGeometry; material: Material }[] {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const source = mesh.geometry as BufferGeometry;
  const ranges = Array.isArray(mesh.material) && source.groups.length ? source.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
  const flip = mesh.matrixWorld.determinant() < 0;
  return ranges.map((range) => {
    let g = new BufferGeometry();
    for (const name of ["position", "normal", "uv"]) {
      const a = source.getAttribute(name);
      // A copy: the geometry may be shared with other meshes, and is about to move.
      if (a) g.setAttribute(name, a.clone());
    }
    if (source.index) {
      const end = Math.min(source.index.count, range.start + range.count);
      g.setIndex(new BufferAttribute(source.index.array.slice(range.start, end), 1));
    }
    g = g.index ? g.toNonIndexed() : g;
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (!g.getAttribute("uv")) g.setAttribute("uv", new BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2));
    g.applyMatrix4(mesh.matrixWorld);
    // A mirrored mesh turns its faces inside out: turn them back.
    if (flip) {
      for (const name of ["position", "normal", "uv"]) {
        const a = g.getAttribute(name) as BufferAttribute;
        const n = a.itemSize;
        const arr = a.array as Float32Array;
        for (let t = 0; t < a.count; t += 3) {
          for (let k = 0; k < n; k++) {
            const tmp = arr[(t + 1) * n + k];
            arr[(t + 1) * n + k] = arr[(t + 2) * n + k];
            arr[(t + 2) * n + k] = tmp;
          }
        }
      }
    }
    return { geometry: g, material: materials[range.materialIndex ?? 0] };
  });
}

const ready = new Map<string, Ready>();
function prepare(id: string): Ready {
  let r = ready.get(id);
  if (r) return r;
  const model = buildModel(id);
  model.updateMatrixWorld(true);
  const bins = new Map<string, { material: Material; wrapper: boolean; inside: boolean; geometries: BufferGeometry[] }>();
  model.traverse((o) => {
    if (!(o instanceof Mesh) || !o.visible) return;
    const wrapper = isWrapper(o);
    const within = isInside(o);
    for (const { geometry, material } of pieces(o)) {
      const key = `${material.uuid}|${wrapper}|${within}`;
      let bin = bins.get(key);
      if (!bin) bins.set(key, (bin = { material, wrapper, inside: within, geometries: [] }));
      bin.geometries.push(geometry);
    }
  });
  const holder = new Group();
  const parts = [...bins.values()].map(({ material, wrapper, inside, geometries }) => {
    const mesh = new Mesh(mergeGeometries(geometries, false)!, material);
    holder.add(mesh);
    return { mesh, wrapper, inside, material };
  });
  // Its size leaves out what shows only on hover.
  const solid = parts.filter((p) => !p.inside).map((p) => p.mesh);
  const bounds = new Box3();
  for (const m of solid) bounds.expandByObject(m);
  r = { holder, parts, hasWrapper: parts.some((p) => p.wrapper), bounds, outline: outlineOf(solid) };
  ready.set(id, r);
  return r;
}

const templates = new Map<string, Group>();
/**
 * A piece's model, to copy into a scene of one's own (with clone): its meshes
 * merged by material, as drawn here, leaving out what shows only on hover.
 * Copies share its geometry and materials, and say what they are a copy of
 * in userData.model.
 */
export function modelTemplate(id: string): Group {
  let t = templates.get(id);
  if (!t) {
    t = new Group();
    for (const part of prepare(id).parts) if (!part.inside) t.add(new Mesh(part.mesh.geometry, part.material));
    // Copies keep it: what each is a copy of, "egg/tens".
    t.userData.model = id;
    templates.set(id, t);
  }
  return t;
}

/** Whether a piece has packaging that can come off. */
export const hasWrapper = (id: string) => prepare(id).hasWrapper;

let renderer: WebGLRenderer | null = null;
let scene: Scene | null = null;
const camera = new PerspectiveCamera();
const depthOnly = new MeshBasicMaterial({ colorWrite: false });

/** See-through copies of the materials, for pieces fading in or out. */
const faded = new Map<Material, Material>();
function fade(material: Material, opacity: number): Material {
  let f = faded.get(material);
  if (!f) {
    f = material.clone();
    f.transparent = true;
    faded.set(material, f);
  }
  f.opacity = material.opacity * opacity;
  return f;
}

/** The shared renderer, its canvas at least `width` by `height` pixels. */
export function canvasAtLeast(width: number, height: number) {
  if (!renderer) {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.autoClear = false;
    scene = new Scene();
    // Soft light from the sky, and a sun from the top left of the screen.
    scene.add(new HemisphereLight(0xffffff, 0xb9a98c, 2.1));
    const sun = new DirectionalLight(0xffffff, 1.6);
    sun.position.set(-0.35, 1, 0.8);
    scene.add(sun);
  }
  const c = renderer.domElement;
  if (c.width < width || c.height < height) renderer.setSize(Math.max(c.width, width), Math.max(c.height, height), false);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, renderer.domElement.width, renderer.domElement.height);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  return renderer.domElement;
}

/** The shared canvas, as last drawn. */
export const sharedCanvas = () => renderer!.domElement;

/** One piece in a group: where it stands on the ground, how big, and what of its packaging shows. */
export type Placed = {
  id: string;
  u: number;
  v: number;
  scale: number;
  wrapper: WrapperMode;
  /** How high above the ground it stands, as on top of others in a stack. */
  lift?: number;
  /** Less than 1 while it fades in or out. */
  opacity?: number;
  /** Degrees it is tipped about the line into the screen, through its origin: the right side goes up. */
  spin?: number;
  /** Degrees it is turned about the upright line through its origin, as seen from above: anticlockwise. */
  turn?: number;
  /** Degrees it is tipped about its own across line (x) through its origin, before it is turned: as a pack leans in a display. */
  tilt?: number;
};

/** The line into the screen, at rest: what a beam tips about. */
const INTO_SCREEN = new Vector3(1, 0, 1).normalize();
const turning = new Quaternion();
const ACROSS = new Vector3(1, 0, 0);
const tipping = new Quaternion();
/** How a piece stands: tipped (about the line into the screen) and tilted (about its own x) first, then turned, as a needle tips in its dial and the dial turns with the scale. */
function standing(p: Placed, q: Quaternion) {
  return q
    .setFromAxisAngle(UP, ((p.turn ?? 0) * Math.PI) / 180)
    .multiply(tipping.setFromAxisAngle(ACROSS, ((p.tilt ?? 0) * Math.PI) / 180))
    .multiply(turning.setFromAxisAngle(INTO_SCREEN, ((p.spin ?? 0) * Math.PI) / 180));
}

/** Where the camera stands at rest, for a group at `center`, `distance` away. */
const atRest = new PerspectiveCamera();
/**
 * Fits the group where the layout gave it room. Looking down at 45°, the
 * ground shows deeper than the isometric drawing allows, so the front can
 * reach out of the svg. Seen from the camera at rest, the group moves into
 * free room (the svg's box, `fit`, or wherever the drawing already reached)
 * and, only if it is still too big, shrinks, keeping its front where the
 * drawing stood it. Gives how much the view widens
 * (`zoom`) and how far the group moves on screen, in drawing units.
 */
function fitting(points: Vector3[], center: Vector3, distance: number, fit: Rect) {
  atRest.position.set(Math.cos(ELEVATION) * Math.cos(Math.PI / 4), Math.sin(ELEVATION), Math.cos(ELEVATION) * Math.sin(Math.PI / 4)).multiplyScalar(distance).add(center);
  atRest.up.copy(UP);
  atRest.lookAt(center);
  atRest.updateMatrixWorld();
  const mid = project(center);
  // From the middle: where the camera shows the group, and where it may go.
  const seen = { l: 0, r: 0, t: 0, b: 0 };
  const room = { l: fit.x - mid.x, r: fit.x + fit.width - mid.x, t: fit.y - mid.y, b: fit.y + fit.height - mid.y };
  // The lowest the drawing shows it: the front of what it stands on.
  let bottom = -Infinity;
  for (const point of points) {
    const corner = point.clone();
    const drawn = project(corner);
    room.l = Math.min(room.l, drawn.x - mid.x);
    room.r = Math.max(room.r, drawn.x - mid.x);
    room.t = Math.min(room.t, drawn.y - mid.y);
    room.b = Math.max(room.b, drawn.y - mid.y);
    bottom = Math.max(bottom, drawn.y - mid.y);
    const v = corner.applyMatrix4(atRest.matrixWorldInverse);
    const f = (distance / -v.z) * K;
    seen.l = Math.min(seen.l, v.x * f);
    seen.r = Math.max(seen.r, v.x * f);
    seen.t = Math.min(seen.t, -v.y * f);
    seen.b = Math.max(seen.b, -v.y * f);
  }
  const zoom = Math.min(1.6, Math.max(1, (seen.r - seen.l) / (room.r - room.l), (seen.b - seen.t) / (room.b - room.t)));
  // Then into the room left, across.
  const shift = (lo: number, hi: number, min: number, max: number) => (hi / zoom > max ? max - hi / zoom : lo / zoom < min ? min - lo / zoom : 0);
  // Up or down, its front standing where the drawing stood it, as far as the room allows.
  let dy = bottom - seen.b / zoom;
  if (seen.b / zoom + dy > room.b) dy = room.b - seen.b / zoom;
  if (seen.t / zoom + dy < room.t) dy = room.t - seen.t / zoom;
  return { zoom, dx: shift(seen.l, seen.r, room.l, room.r), dy };
}
/** The surface a group stands on: a slab from (u0, v0) to (u1, v1), its top at the ground. */
export type Slab = { u0: number; u1: number; v0: number; v1: number; edge: number };

const SAND = paint("#dcc488", { rough: 1 });
const slab = new Mesh(new BoxGeometry(1, 1, 1), SAND);

/**
 * Draws a group of pieces into the shared canvas, in the box (x, y, width,
 * height) counted in pixels from its bottom-left corner. Standing still, the
 * camera shows `frame` (in layout units, as the isometric drawing would) in
 * that box; swung by `turn`, it keeps aiming at the middle of the group.
 */
/** How a group was last seen: the camera's lens and where it stood. */
export type Seen = { projection: Matrix4; world: Matrix4 };

const ray = new Raycaster();
const eye = new PerspectiveCamera();

/**
 * Which of the pieces, as a group was last seen, is under a point of the
 * picture (x and y from -1 to 1, up positive): the index of the nearest one
 * hit, or -1.
 */
export function hitIn(seen: Seen, placed: Placed[], x: number, y: number, accept: (index: number) => boolean = () => true): number {
  eye.projectionMatrix.copy(seen.projection);
  eye.projectionMatrixInverse.copy(seen.projection).invert();
  eye.matrixWorld.copy(seen.world);
  eye.matrixWorldInverse.copy(seen.world).invert();
  ray.setFromCamera(new Vector2(x, y), eye);
  let best = -1;
  let nearest = Infinity;
  placed.forEach((p, i) => {
    if (!accept(i)) return;
    const r = prepare(p.id);
    r.holder.position.set(p.u, p.lift ?? 0, p.v);
    standing(p, r.holder.quaternion);
    r.holder.scale.setScalar(p.scale);
    r.holder.updateMatrixWorld(true);
    const hit = ray.intersectObject(r.holder, true)[0];
    if (hit && hit.distance < nearest) {
      nearest = hit.distance;
      best = i;
    }
  });
  return best;
}

export function drawGroup(placed: Placed[], floor: Slab | null, frame: Rect, box: PixelBox, turn: Turn, fit: Rect = frame, focal = FOCAL): Seen | null {
  const gl = renderer!;
  const s = scene!;
  if (!placed.length && !floor) return null;

  // The middle of the group, and how big it is.
  // Each piece's corners, as it stands, turned and tipped: what the camera must fit in.
  const all = new Box3();
  const points: Vector3[] = [];
  const corners = (outline: Vector3[], scale: number, q: Quaternion, at: Vector3) => {
    for (const o of outline) {
      const c = o.clone().multiplyScalar(scale).applyQuaternion(q).add(at);
      points.push(c);
      all.expandByPoint(c);
    }
  };
  const boxCorners = (b: Box3) => Array.from({ length: 8 }, (_, i) => new Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
  const ready = placed.map((p) => {
    const r = prepare(p.id);
    corners(r.outline, p.scale, standing(p, new Quaternion()), new Vector3(p.u, p.lift ?? 0, p.v));
    return r;
  });
  if (floor) corners(boxCorners(new Box3(new Vector3(floor.u0, -floor.edge, floor.v0), new Vector3(floor.u1, 0, floor.v1))), 1, new Quaternion(), new Vector3());
  const center = all.getCenter(new Vector3());
  const distance = focal * Math.max(40, all.getSize(new Vector3()).length());

  // On an arc round the middle: the isometric angle, swung right by yaw and up by pitch.
  const across = Math.PI / 4 - turn.yaw;
  const up = ELEVATION + turn.pitch;
  camera.position.set(Math.cos(up) * Math.cos(across), Math.sin(up), Math.cos(up) * Math.sin(across)).multiplyScalar(distance).add(center);
  camera.up.copy(UP);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  // The frame, as the isometric drawing shows it, at the middle's distance.
  const mid = project(center);
  const near = distance * 0.25;
  const { zoom, dx, dy } = fitting(points, center, distance, fit);
  const k = (near / distance / K) * zoom;
  camera.projectionMatrix.makePerspective(
    (frame.x - mid.x - dx) * k,
    (frame.x + frame.width - mid.x - dx) * k,
    -(frame.y - mid.y - dy) * k,
    -(frame.y + frame.height - mid.y - dy) * k,
    near,
    distance * 4,
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  drawInto(box);
  if (floor) {
    slab.scale.set(floor.u1 - floor.u0, floor.edge, floor.v1 - floor.v0);
    slab.position.set((floor.u0 + floor.u1) / 2, -floor.edge / 2, (floor.v0 + floor.v1) / 2);
    s.add(slab);
    gl.render(s, camera);
    s.remove(slab);
  }
  placed.forEach((p, i) => drawPiece(p, ready[i]));
  return { projection: camera.projectionMatrix.clone(), world: camera.matrixWorld.clone() };
}

/** Pixels in the shared canvas, from its bottom-left corner. */
type PixelBox = { x: number; y: number; width: number; height: number };

/** Draws from here on only into `box`, over what is there: a fresh depth buffer for it. */
function drawInto(box: PixelBox) {
  const gl = renderer!;
  gl.setScissorTest(true);
  gl.setViewport(box.x, box.y, box.width, box.height);
  gl.setScissor(box.x, box.y, box.width, box.height);
  gl.clearDepth();
}

/**
 * Draws one piece with the camera as it is. One piece at a time; the depth
 * buffer keeps them in front of and behind each other.
 */
function drawPiece(p: Placed, r = prepare(p.id)) {
  const s = scene!;
  r.holder.position.set(p.u, p.lift ?? 0, p.v);
  standing(p, r.holder.quaternion);
  r.holder.scale.setScalar(p.scale);
  const opacity = p.opacity ?? 1;
  for (const part of r.parts) {
    part.mesh.visible = part.inside ? p.wrapper === "hide" : !(part.wrapper && (p.wrapper === "hide" || p.wrapper === "base"));
    part.mesh.material = p.wrapper === "only" && !part.wrapper ? depthOnly : opacity < 1 ? fade(part.material, opacity) : part.material;
  }
  s.add(r.holder);
  renderer!.render(s, camera);
  s.remove(r.holder);
}

/** The camera's angle of view, top to bottom, when it frames a box (drawFitted). */
const FIT_FOV = 30;
/** How much of the picture the pieces fill, in whichever direction they reach its edges first. */
const FIT_FILL = 0.95;

/**
 * Draws a scene of one's own (`root`, with everything in it) into the shared
 * canvas, in `box`, with a fixed camera that never follows the pointer: it
 * looks at the middle of `bounds` from the usual angle (45° round, 45° down),
 * and its picture is framed on what is drawn (every vertex of every visible
 * mesh, as seen from there) so the pieces fill FIT_FILL of it across or up,
 * whichever they reach first, in the middle. So it zooms in and out as the
 * pieces change.
 */
export function drawFitted(root: Object3D, bounds: Box3, box: PixelBox): Seen | null {
  if (bounds.isEmpty()) return null;

  // Standing back along the usual angle from the middle of the box, far enough for a gentle perspective.
  const center = bounds.getCenter(new Vector3());
  const back = new Vector3(Math.cos(ELEVATION) * Math.cos(Math.PI / 4), Math.sin(ELEVATION), Math.cos(ELEVATION) * Math.sin(Math.PI / 4)).normalize();
  const tanFov = Math.tan(((FIT_FOV / 2) * Math.PI) / 180);
  const distance = bounds.getSize(new Vector3()).length() / 2 / tanFov;
  camera.position.copy(back).multiplyScalar(distance).add(center);
  camera.up.copy(UP);
  camera.lookAt(center);
  camera.updateMatrixWorld();

  // Every visible vertex, as the camera sees it: how far across and up it is for each unit ahead.
  const view = camera.matrixWorldInverse;
  root.updateMatrixWorld(true);
  let [x0, x1, y0, y1, nearest, farthest] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, 0];
  const v = new Vector3();
  const m = new Matrix4();
  root.traverseVisible((o) => {
    if (!(o instanceof Mesh)) return;
    const position = o.geometry.getAttribute("position");
    m.multiplyMatrices(view, o.matrixWorld);
    for (let k = 0; k < position.count; k++) {
      v.fromBufferAttribute(position, k).applyMatrix4(m);
      const ahead = -v.z;
      if (ahead <= 0) continue;
      x0 = Math.min(x0, v.x / ahead);
      x1 = Math.max(x1, v.x / ahead);
      y0 = Math.min(y0, v.y / ahead);
      y1 = Math.max(y1, v.y / ahead);
      nearest = Math.min(nearest, ahead);
      farthest = Math.max(farthest, ahead);
    }
  });
  if (x1 < x0) return null;

  // A picture box round them, the picture's shape, with the pieces filling FIT_FILL of it the way they reach first, centred.
  const aspect = box.width / box.height;
  const half = Math.max((y1 - y0) / 2, (x1 - x0) / 2 / aspect) / FIT_FILL;
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const near = Math.max(1, nearest * 0.9);
  camera.projectionMatrix.makePerspective((cx - half * aspect) * near, (cx + half * aspect) * near, (cy + half) * near, (cy - half) * near, near, farthest * 1.1);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  drawInto(box);
  const s = scene!;
  s.add(root);
  renderer!.render(s, camera);
  s.remove(root);
  return { projection: camera.projectionMatrix.clone(), world: camera.matrixWorld.clone() };
}
