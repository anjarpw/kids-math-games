"use client";

import { useEffect, useRef } from "react";
import type { ArtConfig } from "@/items/types";
import { ArtView } from "./art";

/** Ten pieces of one place turning into one piece of the next, or the reverse. */
export type Assembly = {
  smaller: ArtConfig;
  bigger: ArtConfig;
  /** Where each smaller piece is on screen. */
  pieces: DOMRect[];
  /** Where the bigger piece is on screen. */
  whole: DOMRect;
  isReversed: boolean;
};

/**
 * Draws the pieces of an assembly over the page and hands them to the bigger
 * piece's `animateToPieces`, which moves them. Calls `onDone` when it finishes.
 */
export function AssemblyLayer({ assembly, onDone }: { assembly: Assembly; onDone: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const sprites = useRef<(HTMLDivElement | null)[]>([]);
  const whole = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const { smaller, bigger, pieces, isReversed } = assembly;
    const animate = bigger.animateToPieces;
    let live = true;
    const finished = animate
      ? animate(
          pieces.map((rect, i) => ({ element: sprites.current[i]!, rect, size: smaller.size })),
          isReversed,
          { element: whole.current!, rect: assembly.whole, scale: assembly.whole.width / bigger.size.width },
        )
      : Promise.resolve();
    finished.catch(() => {}).then(() => live && done.current());
    const root = layer.current;
    return () => {
      live = false;
      root?.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    };
  }, [assembly]);

  const place = (rect: DOMRect) => ({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
  return (
    <div ref={layer} className="assembly" aria-hidden="true">
      <div ref={whole} className="sprite" style={place(assembly.whole)}>
        <ArtView item={assembly.bigger} still />
      </div>
      {assembly.pieces.map((rect, i) => (
        <div
          key={i}
          ref={(el) => {
            sprites.current[i] = el;
          }}
          className="sprite"
          style={place(rect)}
        >
          <ArtView item={assembly.smaller} still />
        </div>
      ))}
    </div>
  );
}
