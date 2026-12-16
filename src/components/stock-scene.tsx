"use client";

import { useEffect, useRef } from "react";
import { Box3, Mesh, Vector3 } from "three";
import { arrangementFor } from "@/items/arrangement";
import { canvasAtLeast, drawFitted, modelTemplate, sharedCanvas } from "@/items/3d/view";
import { fontsReady } from "@/items/3d/render";
import { boundingBoxOf, rearrangeGroupItems, type BoundingBox3D } from "@/items/units";
import type { ItemSet } from "@/items";
import type { Counts } from "@/game/stocking";
import type { Place } from "@/items/types";

/**
 * The stocking tray in 3D: the pieces on it set out by rearrangeGroupItems
 * (hundreds, then tens, then ones, left to right), one three.js group. The
 * camera is fixed: it does not follow the pointer, only aims at the middle of
 * the group's bounding box, as near as it can stand with all of it in sight,
 * so it zooms in and out as pieces come and go. No animations yet: pieces
 * simply appear.
 */
export function StockScene({ items, counts, className }: { items: ItemSet; counts: Counts; className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current!;
    const canvas = canvasRef.current!;
    // Built here, in the browser only: models print their labels on canvases.
    const template = (place: Place) => modelTemplate(`${items.id}/${place}`);
    const templates = { hundreds: template("hundreds"), tens: template("tens"), ones: template("ones") };
    const root = rearrangeGroupItems(templates, counts, arrangementFor(items));
    const box = boundingBoxOf(root);
    const bounds = box ? toBox3(box) : new Box3();
    let cancelled = false;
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
      if (bounds.isEmpty()) return;
      canvasAtLeast(width, height);
      drawFitted(root, bounds, { x: 0, y: 0, width, height });
      // The drawing is in the shared canvas's bottom-left corner.
      const source = sharedCanvas();
      ctx.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height);
    };
    // Printed faces (labels) need their fonts first.
    fontsReady.then(draw);
    const sizes = new ResizeObserver(draw);
    sizes.observe(host);
    return () => {
      cancelled = true;
      sizes.disconnect();
      // The copies share their template's geometry; only the bounding boxes' are their own.
      root.traverse((o) => {
        if (o instanceof Mesh && o.name === "bounding-box") o.geometry.dispose();
      });
    };
  }, [items, counts]);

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
