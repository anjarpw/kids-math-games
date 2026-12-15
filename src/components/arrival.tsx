"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { ArtConfig, Place } from "@/items/types";
import { ArtView } from "./art";

/** A piece on its way from a button (or where it was dropped) to its spot on the tray. */
export type Arrival = { id: number; place: Place; n: number; from: DOMRect };

const FLY = 450;

/**
 * Flies one piece from `arrival.from` to its spot on the tray, which the tray
 * keeps hidden until it lands. Calls `onLanded` when it is there.
 */
export function ArrivalFlight({ arrival, item, onLanded }: { arrival: Arrival; item: ArtConfig; onLanded: (id: number) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const landed = useRef(onLanded);
  useEffect(() => {
    landed.current = onLanded;
  });

  // Runs after the tray has made the new spot, before the browser paints.
  useLayoutEffect(() => {
    const sprite = el.current!;
    const spot = document.querySelector(`.column-${arrival.place} [data-n="${arrival.n}"] [data-box]`);
    if (!spot) {
      landed.current(arrival.id);
      return;
    }
    const to = spot.getBoundingClientRect();
    Object.assign(sprite.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
    const { from } = arrival;
    const scale = from.width / to.width;
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const flight = sprite.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
        // A little arc on the way.
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 60}px) scale(${(scale + 1) / 2})`, offset: 0.5 },
        { transform: "translate(0px, 0px) scale(1)" },
      ],
      { duration: still ? 0 : FLY, easing: "ease-in-out", fill: "both" },
    );
    let live = true;
    flight.finished.then(() => live && landed.current(arrival.id)).catch(() => {});
    return () => {
      live = false;
      flight.cancel();
    };
  }, [arrival]);

  return (
    <div ref={el} className="sprite arriving" aria-hidden="true">
      <ArtView item={item} still />
    </div>
  );
}
