"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import type { ArtConfig } from "@/items/types";

/** How long a legend shows the whole piece, then the ten it is made of. */
const STEP_MS = 3000;

/* One clock for every legend on the page, so they all change together. */
let beat = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    beat++;
    listeners.forEach((l) => l());
  }, STEP_MS);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** True every other second, the same everywhere. Always false while the page is built. */
export const useBackAndForth = () =>
  useSyncExternalStore(
    subscribe,
    () => beat % 2 === 1,
    () => false,
  );

/** The smaller kind of piece that ten of make `place`, if any. */
export const SMALLER = { hundreds: "tens", tens: "ones", ones: null } as const;

/**
 * One piece, inside an <svg> at (0, 0), that changes back and forth into the
 * ten smaller pieces it is made of, laid where they are inside it. Shows how
 * much it is worth.
 */
export function Breakdown({ whole, part }: { whole: ArtConfig; part: ArtConfig }) {
  const showParts = useBackAndForth();
  const { componentRef: Whole } = whole;
  const { componentRef: Part } = part;
  return (
    <>
      <g className="breakdown-piece" style={{ opacity: showParts ? 0 : 1 }}>
        <Whole />
      </g>
      {(whole.piecePositions ?? []).map((p, i) => (
        <g
          key={i}
          className="breakdown-piece"
          style={{ transform: `translate(${p.x}px, ${p.y}px) scale(${p.scale})`, opacity: showParts ? 1 : 0, "--lift": p.lift ?? 0 } as CSSProperties}
        >
          <Part />
        </g>
      ))}
    </>
  );
}
