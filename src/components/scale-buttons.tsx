"use client";

import { useSyncExternalStore } from "react";
import { applyScale, savedScale, SCALE_KEY, SCALE_MAX, SCALE_MIN, SCALE_STEP } from "./screen-scale";

const CHANGED = "screen-scale-changed";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

/** − and +: the whole app smaller or bigger, kept for next time. */
export function ScaleButtons() {
  const scale = useSyncExternalStore(subscribe, savedScale, () => 1);
  function set(next: number) {
    const s = Math.round(Math.min(SCALE_MAX, Math.max(SCALE_MIN, next)) * 10) / 10;
    try {
      localStorage.setItem(SCALE_KEY, String(s));
    } catch {
      // Not kept, then; it still changes now.
    }
    applyScale(s);
    window.dispatchEvent(new Event(CHANGED));
  }
  return (
    <div className="scale-buttons" role="group" aria-label={`Screen size: ${Math.round(scale * 100)}%`}>
      <button type="button" onClick={() => set(scale - SCALE_STEP)} disabled={scale <= SCALE_MIN + 0.001} aria-label="Make everything smaller">
        −
      </button>
      <span aria-hidden="true">{Math.round(scale * 100)}%</span>
      <button type="button" onClick={() => set(scale + SCALE_STEP)} disabled={scale >= SCALE_MAX - 0.001} aria-label="Make everything bigger">
        +
      </button>
    </div>
  );
}
