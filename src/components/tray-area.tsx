"use client";

import { useState, type PointerEvent } from "react";
import { LiveSvg } from "@/items/3d/piece-image";
import type { ArtConfig } from "@/items/types";

// How much a piece grows under the mouse.
const ENLARGED = 1.5;

/**
 * All the pieces of one place on the tray, laid out by its position function.
 * The drawing grows past its area, and shrinks to fit, if the pieces go outside
 * it. With a mouse, the piece under the pointer grows in place, unwrapped, so
 * what is inside can be counted. `hidden` lists pieces whose spots are kept but
 * which are not drawn yet, while an animation brings them there. `align`
 * says which side of its column the drawing keeps to, so the kinds can stand
 * close together.
 */
/** How wide the pieces of one place stand, from the left of the first to the right of the last, in drawing units. */
export function spread(item: ArtConfig, count: number) {
  if (count === 0) return 0;
  const xs = Array.from({ length: count }, (_, n) => item.positionFn(n).x);
  return Math.max(...xs) + item.size.width - Math.min(...xs);
}

export function TrayArea({ item, count, hidden = [], align = "xMid" }: { item: ArtConfig; count: number; hidden?: number[]; align?: "xMin" | "xMid" | "xMax" }) {
  const { componentRef: Piece, positionFn, size, area } = item;
  const [enlarged, setEnlarged] = useState<number | null>(null);

  const spots = Array.from({ length: count }, (_, n) => ({ n, ...positionFn(n) }));
  // Only as wide as the pieces, so the kinds stand close together; as tall as the area, so they all share one scale.
  const left = Math.min(...spots.map((s) => s.x));
  const top = Math.min(0, ...spots.map((s) => s.y));
  const right = Math.max(...spots.map((s) => s.x + size.width));
  const bottom = Math.max(area.height, ...spots.map((s) => s.y + size.height));
  const shown = enlarged !== null && enlarged < count ? spots[enlarged] : null;
  // Higher pieces are farther back, so they are drawn first.
  const ordered = [...spots].sort((a, b) => a.y - b.y || a.x - b.x);

  function grow(n: number, e: PointerEvent<SVGGElement>) {
    if (!item.zoom || e.pointerType !== "mouse" || e.buttons !== 0) return;
    setEnlarged(n);
  }

  return (
    <LiveSvg
      viewBox={`${left} ${top} ${right - left} ${bottom - top}`}
      preserveAspectRatio={`${align}YMax meet`}
      className="area"
      aria-hidden="true"
      focusable="false"
      onPointerLeave={() => setEnlarged(null)}
      onPointerDown={() => setEnlarged(null)}
    >
      {ordered.map(({ n, x, y }) => (
        <g
          key={n}
          transform={`translate(${x} ${y})`}
          data-n={n}
          onPointerEnter={(e) => !hidden.includes(n) && grow(n, e)}
          className={(shown && enlarged === n) || hidden.includes(n) ? "under-enlarged" : undefined}
        >
          {/* The piece's art box, to find where it is on screen; unpainted, but it takes the pointer, for hover. */}
          <rect data-box width={size.width} height={size.height} fill="none" pointerEvents="all" />
          <Piece />
        </g>
      ))}
      {/* The enlarged copy goes on top of everything, growing up from the original's base. */}
      {shown && (
        <g
          transform={`translate(${shown.x + size.width / 2} ${shown.y + size.height}) scale(${ENLARGED}) translate(${-size.width / 2} ${-size.height})`}
          className="enlarged"
          data-group="enlarged"
        >
          <g className="grow">
            <Piece />
          </g>
        </g>
      )}
    </LiveSvg>
  );
}
