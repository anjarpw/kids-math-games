"use client";

import { useState, useSyncExternalStore, type CSSProperties } from "react";
import type { ArtConfig, Place } from "@/items/types";
import type { ItemSet } from "@/items";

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

/** The ten smaller pieces `place` is made of, if it is made of any. */
export const partOf = (items: ItemSet, place: Place): ArtConfig | null => {
  const smaller = SMALLER[place];
  return smaller ? items[smaller] : null;
};

/** A piece, or the ten smaller pieces it is made of laid where they are inside it, fading from one to the other. */
function WholeOrParts({ whole, part, showParts, quick }: { whole: ArtConfig; part: ArtConfig; showParts: boolean; quick?: boolean }) {
  const { componentRef: Whole } = whole;
  const { componentRef: Part } = part;
  const className = `breakdown-piece${quick ? " breakdown-quick" : ""}`;
  return (
    <>
      <g className={className} style={{ opacity: showParts ? 0 : 1 }}>
        <Whole />
      </g>
      {(whole.piecePositions ?? []).map((p, i) => (
        <g
          key={i}
          className={className}
          style={{ transform: `translate(${p.x}px, ${p.y}px) scale(${p.scale})`, opacity: showParts ? 1 : 0, "--rise": p.lift ?? 0 } as CSSProperties}
        >
          <Part />
        </g>
      ))}
    </>
  );
}

/**
 * One piece, inside an <svg> at (0, 0), that changes back and forth into the
 * ten smaller pieces it is made of, laid where they are inside it. Shows how
 * much it is worth.
 */
export function Breakdown({ whole, part }: { whole: ArtConfig; part: ArtConfig }) {
  return <WholeOrParts whole={whole} part={part} showParts={useBackAndForth()} />;
}

/**
 * One piece, inside an <svg> at (0, 0). With the mouse over it, a ten or a
 * hundred opens into the ten smaller pieces it is made of, until the mouse
 * leaves.
 */
export function HoverParts({ item, part }: { item: ArtConfig; part: ArtConfig | null }) {
  const [open, setOpen] = useState(false);
  const { componentRef: Piece, size } = item;
  if (!part) return <Piece />;
  return (
    <g onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)} onPointerLeave={() => setOpen(false)}>
      {/* Something to point at: the pieces themselves are drawn over the page. */}
      <rect width={size.width} height={size.height} fill="transparent" />
      <WholeOrParts whole={item} part={part} showParts={open} quick />
    </g>
  );
}
