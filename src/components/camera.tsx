"use client";

import { useEffect, useRef, useState, type PointerEvent, type RefObject, type WheelEvent } from "react";

/*
 * A camera over a flat picture in an svg: how near it is, and where its
 * middle is. A board gives it the picture's full box; it gives back the
 * viewBox to show. Moved with the four arrow buttons of a CameraPad (or, where
 * the page allows, by dragging), zoomed with its − and +.
 */

/**
 * How near (1: all the picture in sight), and where the view's middle is,
 * from the picture's middle, as a share of the picture's width (x) and height
 * (y). The middle never goes past the picture's edge.
 */
export type Camera = { zoom: number; x: number; y: number };

/** A box in an svg's units. */
type Box = { x: number; y: number; width: number; height: number };

/** How near the camera comes at most and least, and how much a step of − or +, or of the wheel, changes it. */
const ZOOM = { min: 1, max: 3, step: 1.25 };
/** How far an arrow moves the view: this share of what is in sight. */
const PAN_STEP = 0.2;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The viewBox a camera shows of a picture `full` big: x, y, width and height. */
export function viewOf(full: Box, camera: Camera): [number, number, number, number] {
  const width = full.width / camera.zoom;
  const height = full.height / camera.zoom;
  const x = full.x + full.width * (0.5 + camera.x);
  const y = full.y + full.height * (0.5 + camera.y);
  return [x - width / 2, y - height / 2, width, height];
}

/** A camera, starting `zoom` near in the picture's middle, and the ways to move it. */
export function useCamera(zoom = 1) {
  const start: Camera = { zoom, x: 0, y: 0 };
  const [camera, setCamera] = useState<Camera>(start);
  const drag = useRef<{ id: number; x: number; y: number; from: Camera } | null>(null);
  const move = (c: Camera, x: number, y: number): Camera => ({ ...c, x: clamp(x, -0.5, 0.5), y: clamp(y, -0.5, 0.5) });
  const zoomBy = (factor: number) => setCamera((c) => ({ ...c, zoom: clamp(c.zoom * factor, ZOOM.min, ZOOM.max) }));
  return {
    camera,
    /** Moves the view a step: dx to the right, dy down, each -1, 0 or 1. */
    pan: (dx: number, dy: number) => setCamera((c) => move(c, c.x + (dx * PAN_STEP) / c.zoom, c.y + (dy * PAN_STEP) / c.zoom)),
    zoomBy,
    reset: () => setCamera(start),
    canZoomIn: camera.zoom < ZOOM.max,
    canZoomOut: camera.zoom > ZOOM.min,
    /** Dragging the box the picture `full` is in moves the view with the pointer; the wheel zooms. */
    dragHandlers: (full: Box) => {
      /** Svg units for each screen pixel, the picture fitted in its box (as preserveAspectRatio meet does). */
      const perPixel = (el: HTMLElement, c: Camera) => Math.max(full.width / c.zoom / el.clientWidth, full.height / c.zoom / el.clientHeight);
      return {
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
          if (e.button !== 0) return;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: camera };
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: PointerEvent<HTMLElement>) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const k = perPixel(e.currentTarget, d.from);
          setCamera(move(d.from, d.from.x - ((e.clientX - d.x) * k) / full.width, d.from.y - ((e.clientY - d.y) * k) / full.height));
        },
        onPointerUp: (e: PointerEvent<HTMLElement>) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        },
        onPointerCancel: () => {
          drag.current = null;
        },
        onWheel: (e: WheelEvent<HTMLElement>) => zoomBy(e.deltaY < 0 ? ZOOM.step : 1 / ZOOM.step),
      };
    },
  };
}

export type CameraControl = ReturnType<typeof useCamera>;

/**
 * The camera's buttons, in a cross: the four arrows move the view, − and +
 * zoom, and the middle one goes back to the start. A press here does not
 * reach the board under it.
 */
export function CameraPad({ control, className }: { control: CameraControl; className?: string }) {
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return (
    <div className={`camera-pad ${className ?? ""}`} role="group" aria-label="Camera" onPointerDown={stop} onPointerMove={stop} onClick={stop} onWheel={stop}>
      <button type="button" className="camera-out" onClick={() => control.zoomBy(1 / ZOOM.step)} disabled={!control.canZoomOut} aria-label="Zoom out">
        −
      </button>
      <button type="button" className="camera-up" onClick={() => control.pan(0, -1)} aria-label="Move up">
        ↑
      </button>
      <button type="button" className="camera-in" onClick={() => control.zoomBy(ZOOM.step)} disabled={!control.canZoomIn} aria-label="Zoom in">
        +
      </button>
      <button type="button" className="camera-left" onClick={() => control.pan(-1, 0)} aria-label="Move left">
        ←
      </button>
      <button type="button" className="camera-reset" onClick={control.reset} aria-label="Back to the start">
        ⟲
      </button>
      <button type="button" className="camera-right" onClick={() => control.pan(1, 0)} aria-label="Move right">
        →
      </button>
      <button type="button" className="camera-down" onClick={() => control.pan(0, 1)} aria-label="Move down">
        ↓
      </button>
    </div>
  );
}

/**
 * The part of a full-screen board that nothing stands over: its size in
 * pixels, and how far in from each edge the clear part starts. What stands
 * over it: the title, the controls, the guide and the camera's buttons
 * (found in the board's <main>), and the shades along the top and bottom
 * (SHADE).
 */
export type ClearArea = { width: number; height: number; top: number; right: number; bottom: number; left: number };

/** The fog over a full-screen board (see .game.tour .board-tour::after): how much of its height it takes at the top and the bottom, and of its width at the right. */
const SHADE = { top: 0.15, bottom: 0.17, right: 0.35 };
/** Room kept between what stands over the board and what the camera frames. */
const CLEAR_GAP = 12;

/** Measures a full-screen board's clear area, again whenever the page changes size. Null until it is measured. */
/** What stands over a full-screen board, in its <main>: the title, the controls, the guide and the camera's buttons, wherever they are. */
const COVERS = ":scope > header, :scope > .controls, :scope > .guide, :scope .camera-pad";

/** Measures a board's clear area; `fogged`: whether the board has the fog along its edges (the tour and the times grid do, the scale not). */
export function useClearArea(boardRef: RefObject<HTMLElement | null>, fogged = true) {
  const [area, setArea] = useState<ClearArea | null>(null);
  useEffect(() => {
    const board = boardRef.current;
    const main = board?.closest("main");
    if (!board || !main) return;
    const measure = () => {
      const b = board.getBoundingClientRect();
      const fog = fogged ? SHADE : { top: 0, right: 0, bottom: 0 };
      const clear = { width: b.width, height: b.height, top: fog.top * b.height, right: fog.right * b.width, bottom: fog.bottom * b.height, left: 0 };
      for (const el of main.querySelectorAll(COVERS)) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        // Whichever way it covers least: from the top, the bottom, the left or the right.
        const cuts = [
          { side: "top", by: r.bottom - b.top },
          { side: "bottom", by: b.bottom - r.top },
          { side: "left", by: r.right - b.left },
          { side: "right", by: b.right - r.left },
        ] as const;
        const least = cuts.reduce((a, c) => (c.by < a.by ? c : a));
        clear[least.side] = Math.max(clear[least.side], least.by + CLEAR_GAP);
      }
      setArea(clear);
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(board);
    for (const el of main.querySelectorAll(COVERS)) sizes.observe(el);
    return () => sizes.disconnect();
  }, [boardRef, fogged]);
  return area;
}

/** How near a framed view may come: this many times the view of the whole board, no more. */
const MAX_BOARD_ZOOM = 2;

/**
 * The viewBox that frames `box` (in an svg's units) in the clear part of a
 * board `area` describes: as near as it can come with all of the box in the
 * clear part, in its middle; then nearer, or moved, by `camera` (its x and y
 * as a share of the box). Never nearer than MAX_BOARD_ZOOM times the view
 * that frames all of `board`, the whole picture, however small the box or
 * near the camera. The svg fills the board, so the viewBox has the board's
 * shape.
 */
export function framedView(box: Box, area: ClearArea, camera: Camera, board: Box = box, maxZoom = MAX_BOARD_ZOOM): [number, number, number, number] {
  const clearW = Math.max(1, area.width - area.left - area.right);
  const clearH = Math.max(1, area.height - area.top - area.bottom);
  const fit = (b: Box) => Math.max(b.width / clearW, b.height / clearH);
  const perPixel = Math.max(fit(box) / camera.zoom, fit(board) / maxZoom);
  const middle = { x: box.x + box.width * (0.5 + camera.x), y: box.y + box.height * (0.5 + camera.y) };
  const clearMiddle = { x: area.left + clearW / 2, y: area.top + clearH / 2 };
  return [middle.x - clearMiddle.x * perPixel, middle.y - clearMiddle.y * perPixel, area.width * perPixel, area.height * perPixel];
}

/**
 * How slowly the view follows its target: each frame it goes 1/GLIDE of the
 * way that is left (p += (target - p) / GLIDE), so it sets off quickly and
 * slows as it comes in. More than 1; bigger is slower.
 */
const GLIDE = 8;
/** Near enough, in the svg's units: the view lands on its target. */
const LANDED = 0.05;

/** A viewBox that follows `target` smoothly when it changes, rather than jumping: see GLIDE. */
export function useGlidingView(target: [number, number, number, number]) {
  const [shown, setShown] = useState(target);
  const now = useRef(target);
  const key = target.map((n) => n.toFixed(2)).join(" ");
  useEffect(() => {
    let frame = 0;
    const step = () => {
      const p = now.current;
      const next = p.map((v, i) => v + (target[i] - v) / GLIDE) as [number, number, number, number];
      const landed = next.every((v, i) => Math.abs(target[i] - v) < LANDED);
      now.current = landed ? target : next;
      setShown(now.current);
      if (!landed) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // The target is followed by its value, not by the array it comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return shown.join(" ");
}
