"use client";

import { useCallback, useEffect, useRef } from "react";
import { Box3, Group, Matrix4, Mesh, PerspectiveCamera, Quaternion, Raycaster, Vector2, Vector3, type Object3D } from "three";
import { arrangementFor } from "@/items/arrangement";
import { canvasAtLeast, drawFitted, modelTemplate, sharedCanvas, type Seen } from "@/items/3d/view";
import { fontsReady } from "@/items/3d/render";
import { modelBox, partsOf } from "@/items/3d/registry";
import { boundingBoxOf, rearrangeGroupItems, type BoundingBox3D } from "@/items/units";
import type { ItemSet } from "@/items";
import type { Counts } from "@/game/stocking";
import type { Place } from "@/items/types";

/** Each place's model, as rearrangeGroupItems takes them. In the browser only: models print their labels on canvases. */
export function templatesFor(items: ItemSet) {
  const template = (place: Place) => modelTemplate(`${items.id}/${place}`);
  return { hundreds: template("hundreds"), tens: template("tens"), ones: template("ones") };
}

/**
 * The stocking tray in 3D: the pieces on it set out by rearrangeGroupItems
 * (hundreds, then tens, then ones, left to right), one three.js group, drawn
 * by a FittedScene. With `animate`, a piece added grows in and one taken away
 * shrinks out, the others moving to their new places.
 */
export function StockScene({ items, counts, animate, className }: { items: ItemSet; counts: Counts; animate?: boolean; className?: string }) {
  const build = useCallback(() => rearrangeGroupItems(templatesFor(items), counts, arrangementFor(items)), [items, counts]);
  return <FittedScene build={build} animate={animate} className={className} />;
}

/**
 * A piece made of ten others when the scene changes, as when ten ones are
 * carried into a ten: its key, its model, and the keys of the ten, in the
 * order of the places they take inside it (partsOf). One that is not in the
 * scene itself, being inside another made piece, is listed too, so the ten it
 * was made of can find their way in.
 */
export type Made = { key: string; model: string; from: string[] };

/** What `build` gives back: the pieces, each named with its own key, and any pieces made of ten others, in root.userData.made. */
export type SceneRoot = Group & { userData: { made?: Made[] } };

/** How long the pieces take to move from one scene to the next, unless a scene says otherwise. */
const CHANGE_MS = 1100;
/** How long a ten or a hundred stays open, once clicked. */
const OPEN_MS = 3000;
/** How long it takes to open or close. */
const OPENING_MS = 350;
/** How far apart its pieces spread when it opens, from its middle: a quarter again. */
const SPREAD = 0.25;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
/** Grows a little past its size and back, as it lands. */
const easeOutBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
/** How far through the span from `a` to `b` (fractions of the change) the change is at t: 0 before, 1 after. */
const within = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** A matrix part way from a to b: places and sizes in a straight line, turns the shortest way round. */
function between(a: Matrix4, b: Matrix4, t: number, out = new Matrix4()) {
  const [pa, qa, sa] = [new Vector3(), new Quaternion(), new Vector3()];
  const [pb, qb, sb] = [new Vector3(), new Quaternion(), new Vector3()];
  a.decompose(pa, qa, sa);
  b.decompose(pb, qb, sb);
  return out.compose(pa.lerp(pb, t), qa.slerp(qb, t), sa.lerp(sb, t));
}

/** A piece at `at`, grown to `size` (0 to 1) about the middle of its footing, so it grows up out of the ground. */
function grown(object: Object3D, at: Matrix4, size: number) {
  const box = modelBox(object.userData.model);
  const foot = new Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
  const s = Math.max(size, 1e-4);
  const about = new Matrix4().makeTranslation(foot.x, foot.y, foot.z).multiply(new Matrix4().makeScale(s, s, s)).multiply(new Matrix4().makeTranslation(-foot.x, -foot.y, -foot.z));
  return at.clone().multiply(about);
}

/** A placed piece's key, model and where it is. */
type Laid = { pieces: Map<string, Object3D>; made: Map<string, Made> };

/**
 * Where a piece is, by its key, in a scene: its own place if it is in it;
 * or, if it went into a made piece, its place inside that one (found the same
 * way, so a ten inside a hundred works too). Null if neither.
 */
function placeOf(laid: Laid, key: string): Matrix4 | null {
  const piece = laid.pieces.get(key);
  if (piece) return piece.matrix.clone();
  for (const m of laid.made.values()) {
    const i = m.from.indexOf(key);
    if (i < 0) continue;
    const whole = placeOf(laid, m.key);
    const part = partsOf(m.model)?.[i];
    if (!whole) return null;
    return part ? whole.multiply(part.matrix) : whole;
  }
  return null;
}

/** What one piece does while the scene changes, at t from 0 to 1: where it is, and whether it is there. */
type Track = { object: Object3D; at: (t: number) => Matrix4 | null };

/**
 * The tracks from one scene to the next. A piece in both moves. A piece that
 * goes into a made piece flies to its place inside it, and is gone once the
 * made piece is there; a made piece comes at that moment. Going the other
 * way, a made piece that breaks up goes first, and its pieces come out of
 * their places inside it. Anything else grows in or shrinks out where it is.
 */
function tracksBetween(before: Laid, after: Laid, stage: Group): Track[] {
  const MERGED = 0.65; // the pieces have arrived: the made piece takes their place
  const BROKEN = 0.25; // a made piece breaks up into its pieces
  const tracks: Track[] = [];
  for (const [key, object] of after.pieces) {
    const to = object.matrix.clone();
    const was = before.pieces.get(key);
    if (was) {
      const from = was.matrix.clone();
      tracks.push({ object, at: (t) => between(from, to, ease(t)) });
      continue;
    }
    const inside = placeOf(before, key);
    if (inside) tracks.push({ object, at: (t) => (t < BROKEN ? null : between(inside, to, ease(within(t, BROKEN, 1)))) });
    else if (after.made.has(key)) tracks.push({ object, at: (t) => (t < MERGED ? null : grown(object, to, 0.85 + 0.15 * easeOutBack(within(t, MERGED, 1)))) });
    else tracks.push({ object, at: (t) => (t <= 0 ? null : grown(object, to, easeOutBack(within(t, 0, 0.6)))) });
  }
  for (const [key, object] of before.pieces) {
    if (after.pieces.has(key)) continue;
    stage.add(object);
    const from = object.matrix.clone();
    const into = placeOf(after, key);
    if (into) tracks.push({ object, at: (t) => (t >= MERGED ? null : between(from, into, ease(within(t, 0, MERGED)))) });
    else if (before.made.has(key)) tracks.push({ object, at: (t) => (t >= BROKEN ? null : from) });
    else tracks.push({ object, at: (t) => (t >= 0.4 ? null : grown(object, from, 1 - ease(within(t, 0, 0.4)))) });
  }
  return tracks;
}

/** The pieces of a built scene, by key, taken out into a stage of their own, each placed by its matrix. */
function takePieces(root: SceneRoot): { stage: Group; laid: Laid } {
  root.updateMatrixWorld(true);
  const pieces = new Map<string, Object3D>();
  root.traverse((o) => {
    if (o.name && o.userData.model) pieces.set(o.name, o);
  });
  const stage = new Group();
  for (const object of pieces.values()) {
    object.matrix.copy(object.matrixWorld);
    object.matrixAutoUpdate = false;
    stage.add(object);
  }
  return { stage, laid: { pieces, made: new Map((root.userData.made ?? []).map((m) => [m.key, m])) } };
}

/**
 * A three.js group, made by `build`, drawn on a canvas filling the box: its
 * pieces each named with a key, with an invisible bounding-box mesh round
 * them all, as rearrangeGroupItems makes them. The camera is fixed: it does
 * not follow the pointer, only aims at the middle of the bounding box, as
 * near as it can stand with all of it in sight, so it zooms in and out as
 * pieces come and go. Built again whenever `build` changes; with `animate`,
 * the pieces move from the old scene to the new (see tracksBetween), taking
 * `changeMs`. A ten or
 * a hundred, clicked, opens into the ten pieces it is made of, for a while.
 * A piece with a function userData.everyFrame(now) has it called every frame
 * while it shows, to change itself.
 */
export function FittedScene({ build, animate = false, changeMs = CHANGE_MS, className }: { build: () => SceneRoot; animate?: boolean; changeMs?: number; className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** The scene as it is drawn now, kept from one build to the next, for the move between them. */
  const shownRef = useRef<{ laid: Laid; bounds: Box3 } | null>(null);

  useEffect(() => {
    const host = hostRef.current!;
    const canvas = canvasRef.current!;
    // Built here, in the browser only: models print their labels on canvases.
    const root = build();
    const box = boundingBoxOf(root);
    const bounds = box ? toBox3(box) : new Box3();
    const { stage, laid } = takePieces(root);
    // The copies share their template's geometry; only the bounding boxes' are their own.
    root.traverse((o) => {
      if (o instanceof Mesh && o.name === "bounding-box") o.geometry.dispose();
    });

    const before = shownRef.current;
    shownRef.current = { laid, bounds };
    const tracks = animate && before ? tracksBetween(before.laid, laid, stage) : [];
    // Each piece where it starts, before the first frame is drawn.
    for (const { object, at } of tracks) {
      const m = at(0);
      object.visible = m !== null;
      if (m) object.matrix.copy(m);
    }
    const fromBounds = before?.bounds.clone() ?? bounds.clone();
    let changeStart: number | null = tracks.length ? -1 : null;
    let seen: Seen | null = null;
    let cancelled = false;
    let frame = 0;

    // Opened pieces: the piece hidden, its parts in its place, until `until`.
    const opened = new Map<Object3D, { parts: { object: Object3D; packed: Matrix4; spread: Matrix4 }[]; start: number }>();

    const draw = () => {
      if (cancelled) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(host.clientWidth * dpr);
      const height = Math.round(host.clientHeight * dpr);
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, width, height);
      const t = changeStart === null ? 1 : changeStart < 0 ? 0 : Math.min(1, (performance.now() - changeStart) / changeMs);
      const view = new Box3(fromBounds.min.clone().lerp(bounds.min, ease(t)), fromBounds.max.clone().lerp(bounds.max, ease(t)));
      if (view.isEmpty()) return;
      canvasAtLeast(width, height);
      seen = drawFitted(stage, view, { x: 0, y: 0, width, height });
      // The drawing is in the shared canvas's bottom-left corner.
      const source = sharedCanvas();
      ctx.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height);
    };

    /** One step of whatever is moving; true while anything still is. */
    const step = (now: number) => {
      let moving = false;
      if (changeStart !== null) {
        if (changeStart < 0) changeStart = now;
        const t = Math.min(1, (now - changeStart) / changeMs);
        for (const { object, at } of tracks) {
          const m = at(t);
          object.visible = m !== null;
          if (m) object.matrix.copy(m);
        }
        if (t < 1) moving = true;
        else {
          // Done: what went is taken out of the stage.
          for (const { object } of tracks) if (!laid.pieces.has(object.name)) stage.remove(object);
          changeStart = null;
        }
      }
      for (const [whole, o] of opened) {
        const age = now - o.start;
        const open = age < OPENING_MS ? ease(age / OPENING_MS) : age < OPEN_MS - OPENING_MS ? 1 : ease(Math.max(0, (OPEN_MS - age) / OPENING_MS));
        for (const p of o.parts) between(p.packed, p.spread, open, p.object.matrix);
        if (age >= OPEN_MS) {
          for (const p of o.parts) stage.remove(p.object);
          whole.visible = true;
          opened.delete(whole);
        } else moving = true;
      }
      // Pieces that change by themselves, frame by frame, such as a pulsing tint: drawn again for as long as they are there.
      for (const piece of stage.children) {
        if (piece.visible && typeof piece.userData.everyFrame === "function") {
          piece.userData.everyFrame(now);
          moving = true;
        }
      }
      return moving;
    };

    const tick = (now: number) => {
      frame = 0;
      const moving = step(now);
      draw();
      if (moving && !cancelled) frame = requestAnimationFrame(tick);
    };
    const run = () => {
      if (!frame && !cancelled) frame = requestAnimationFrame(tick);
    };

    /** Opens a ten or a hundred into its ten pieces, each moved out a little from its middle, as if pulled apart. */
    const openUp = (whole: Object3D) => {
      const parts = partsOf(whole.userData.model);
      if (!parts || opened.has(whole) || !whole.visible) return;
      const middle = modelBox(whole.userData.model).getCenter(new Vector3());
      whole.visible = false;
      opened.set(whole, {
        start: performance.now(),
        parts: parts.map(({ model, matrix }) => {
          const object = modelTemplate(model).clone();
          object.matrixAutoUpdate = false;
          stage.add(object);
          const at = new Vector3().setFromMatrixPosition(matrix);
          const out = at.clone().sub(middle).multiplyScalar(SPREAD);
          const packed = whole.matrix.clone().multiply(matrix);
          const spread = whole.matrix.clone().multiply(new Matrix4().makeTranslation(out.x, out.y, out.z)).multiply(matrix);
          object.matrix.copy(packed);
          return { object, packed, spread };
        }),
      });
      run();
    };

    // A click: the piece under it, found by the camera the scene was last drawn with.
    const eye = new PerspectiveCamera();
    const ray = new Raycaster();
    const click = (e: MouseEvent) => {
      if (!seen) return;
      const r = canvas.getBoundingClientRect();
      eye.projectionMatrix.copy(seen.projection);
      eye.projectionMatrixInverse.copy(seen.projection).invert();
      eye.matrixWorld.copy(seen.world);
      eye.matrixWorldInverse.copy(seen.world).invert();
      ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), eye);
      stage.updateMatrixWorld(true);
      for (const hit of ray.intersectObjects(stage.children, true)) {
        let piece: Object3D | null = hit.object;
        while (piece && piece.parent !== stage) piece = piece.parent;
        if (piece?.visible && piece.name) return openUp(piece);
      }
    };
    host.addEventListener("click", click);

    // Printed faces (labels) need their fonts first.
    fontsReady.then(() => {
      draw();
      if (changeStart !== null || stage.children.some((p) => p.userData.everyFrame)) run();
    });
    const sizes = new ResizeObserver(draw);
    sizes.observe(host);
    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      host.removeEventListener("click", click);
      sizes.disconnect();
      // Cut short, the pieces stay where they are: the next scene moves them on from there. Opened pieces close.
      for (const [whole, o] of opened) {
        for (const p of o.parts) stage.remove(p.object);
        whole.visible = true;
      }
    };
  }, [build, animate, changeMs]);

  return (
    <div ref={hostRef} className={`stock-scene ${className ?? ""}`}>
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}

/** A bounding box (its lowest corner and size) as three.js keeps one. */
function toBox3({ refPosition: at, size }: BoundingBox3D): Box3 {
  return new Box3(new Vector3(at.x, at.y, at.z), new Vector3(at.x + size.x, at.y + size.y, at.z + size.z));
}
